/**
 * Ideas (docs/content/RESOURCE-LIBRARY.md, Tim 2 Dec 2026): anyone signed in suggests an idea for the booklets or the
 * library as a whole. Colleagues add Me too or a reply; an editor answers Planned, Not now or Done. Ideas never go
 * into the nightly build queue. The calls to the site Worker (scripts/cloudflare/library-ideas.mjs).
 */
import { siteBase } from "../site/routes";

export type IdeaTag = "layout" | "year" | "formats" | "process" | "other";
export type IdeaAnswer = "planned" | "not-now" | "done";
export const ideaTags: Record<IdeaTag, string> = { layout: "Booklet layout", year: "A year group", formats: "Formats", process: "How MathsDock works", other: "Something else" };
/** The tags offered when suggesting an idea in the Noticeboard. How MathsDock works comes only from Suggest an improvement
 * on the Settings page, which names the step. */
export const pickableIdeaTags: IdeaTag[] = ["layout", "year", "formats", "other"];
/** The longest step name an idea about How MathsDock works keeps (the Worker cuts it). */
export const IDEA_STEP_MAX = 80;
export const ideaAnswers: Record<IdeaAnswer, string> = { planned: "Planned", "not-now": "Not now", done: "Done" };
export const IDEA_TEXT_MAX = 2000;

export type IdeaReply = { who: string; when: string; text: string; mine: boolean };
export type Idea = {
  number: number; tag: IdeaTag; /** How MathsDock works only: the step it is about, such as "Cover › Script checks only". */ step?: string; text: string; who: string; when: string; mine: boolean; metoo: number; metooMine: boolean; replies: IdeaReply[];
  answer?: { status: IdeaAnswer; who: string; when: string; text: string };
};
export type Ideas = { ideas: Idea[]; canAnswer: boolean };
export type IdeaAction =
  | { action: "suggest"; tag: IdeaTag; text: string; step?: string }
  | { action: "metoo"; number: number }
  | { action: "reply"; number: number; text: string }
  | { action: "answer"; number: number; status: IdeaAnswer; text?: string };

export async function loadIdeas(fetcher: typeof fetch = fetch): Promise<Ideas> {
  const response = await fetcher(`${siteBase()}api/library/ideas`, { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !Array.isArray(data.ideas)) throw new Error(data.error || "Ideas could not be loaded.");
  return { ideas: data.ideas, canAnswer: data.canAnswer === true };
}

export async function sendIdea(body: IdeaAction, fetcher: typeof fetch = fetch): Promise<void> {
  const response = await fetcher(`${siteBase()}api/library/ideas`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "That could not be saved. Try again in a minute.");
}

/** The first line of an idea, as its title on the board. */
export const ideaTitle = (text: string) => text.split("\n")[0].trim();
