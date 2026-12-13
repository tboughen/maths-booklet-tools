import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { engineSet, familyCatalogue, searchFamilies, type CatalogueFamily } from "../../packages/resource-core/src/engine-cards";
import { familyById } from "../../packages/resource-core/src/families/index";
import { newSeed } from "../../packages/resource-core/src/engine/random";
import { toolFailure } from "./tool-error";

/**
 * The question engine through the connector (Tim, 13 Dec 2026: the MCP connector and Cover take questions from the
 * engine). One tool: search for a family by objective code or words, then ask it for cards at chosen levels. The cards
 * go into create_worksheet or create_booklet unchanged: they keep `made` (family, version, level, seed), their hidden
 * answers were worked out two ways by the family, and nothing is calculated here.
 */
const MAX_LIST = 30;
const MAX_CARDS = 24;

const DESCRIPTION =
  "Questions from MathsDock's question engine: tested question families, each tied to a scheme objective, with named levels (easiest first) and answers checked two ways. " +
  "Call with search (an objective code such as A4.05, or words such as 'bearings') to list families and their levels. " +
  "Call with family and levels (one number per question, e.g. [1,1,2,2,3]) to get cards: a planned set with no repeats and no two questions next to each other sharing an answer. " +
  "Put each card into create_worksheet or create_booklet exactly as returned (keep made, items, hidden answers and blanks); never rewrite its numbers or answers. " +
  "Use a family whenever one covers the objective, and write questions by hand only where none does. " +
  "help 'none' or 'frame' asks for less scaffolding where the family offers it (retrieval, starters; a family without it ignores it, one that needs its layout refuses it); leave it out for a first lesson. " +
  "The same seed gives the same cards again.";

const inputSchema = z
  .object({
    search: z.string().max(80).optional().describe("Objective code or words to find families. Empty lists every family's id and objective."),
    family: z.string().min(1).max(80).optional().describe("A family id from a search, to make cards."),
    levels: z.array(z.number().int().min(1).max(20)).min(1).max(MAX_CARDS).optional().describe("One level per card, in order."),
    seed: z.string().min(1).max(40).optional().describe("Repeat a set: the seed a previous call returned."),
    help: z.enum(["none", "frame"]).optional().describe("Less scaffolding, where the family offers it."),
  })
  .strict();

// M13: every tool declares its reply; a search lists families, a family call returns cards.
const outputSchema = z
  .object({
    found: z.number().int().optional(),
    families: z.array(z.unknown()).optional(),
    family: z.string().optional(),
    seed: z.string().optional(),
    cards: z.array(z.unknown()).optional(),
  })
  .passthrough();

const describeFamily = (f: CatalogueFamily) => ({ id: f.id, objective: f.objective, title: f.title, levels: f.levels.map((l) => `${l.level} ${l.name}`) });

const fail = (message: string) => Object.assign(Error(message), { code: "invalid_input" });

export function engineTools() {
  function run(args: z.infer<typeof inputSchema>) {
    if (!args.family) {
      const found = searchFamilies(familyCatalogue(), args.search ?? "");
      const value = args.search?.trim()
        ? { found: found.length, families: found.slice(0, MAX_LIST).map(describeFamily), ...(found.length > MAX_LIST ? { more: `${found.length - MAX_LIST} more: search with more words.` } : {}), ...(found.length ? {} : { none: "No family covers this. Write these questions by hand." }) }
        : { found: found.length, families: found.map((f) => `${f.objective} ${f.id}`), next: "Search with an objective code to see a family's levels." };
      return { structuredContent: value, content: [{ type: "text" as const, text: JSON.stringify(value) }] };
    }
    const family = familyById(args.family);
    if (!family) throw fail(`The question engine has no family "${args.family}". Search for one first.`);
    if (!args.levels) throw fail("Give levels: one level number per card, e.g. [1, 2, 3].");
    const most = family.levels.length;
    const bad = args.levels.find((l) => l > most);
    if (bad) throw fail(`${family.title} has ${most} level${most === 1 ? "" : "s"}; level ${bad} does not exist.`);
    const seed = args.seed ?? newSeed();
    const cards = engineSet(family.id, args.levels, { seed, help: args.help });
    if (typeof cards === "string") throw fail(args.help ? `${family.title} does not offer help "${args.help}" at these levels. Call again without help.` : cards);
    const value = {
      family: family.id,
      objective: family.objective,
      title: family.title,
      version: family.version,
      seed,
      cards,
      next: "Put these cards into create_worksheet or create_booklet unchanged. For new numbers, call again without seed.",
    };
    return { structuredContent: value, content: [{ type: "text" as const, text: JSON.stringify(value) }] };
  }

  function register(server: McpServer) {
    server.registerTool(
      "question_engine",
      {
        description: DESCRIPTION,
        inputSchema,
        outputSchema,
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      },
      async (args) => {
        try {
          return run(args);
        } catch (e) {
          // A refusal of this input says why; anything else is ours, and its detail stays hidden.
          if ((e as { code?: unknown }).code === "invalid_input") return toolFailure(e, { code: "invalid_input", message: "The question engine could not make these questions.", fieldHint: "Search for a family first, then give its id and levels." });
          return toolFailure(e, { code: "internal", message: "The question engine could not make these questions. Try again.", opaque: true });
        }
      },
    );
  }
  return { register, run };
}
