import { createServer } from "node:http";
import { copyMetrics } from "./worked-size";
import type { IncomingMessage } from "node:http";
import type { ContentBlock } from "@modelcontextprotocol/sdk/types.js";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { MathsDockMcpServer, serverVersion } from "./tool-metadata";
import servicePackage from "./package.json" with { type: "json" };
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  documentFromEnvelope,
  describeGraph,
  editorLink,
  graphHash,
  GraphError,
  graphWarnings,
  MAX_REQUEST_BYTES,
  RENDERER_VERSION,
} from "../../packages/graph-core/src/interchange";
import { PORTABLE_NOTE, portableEnvelope, type GraphEnvelope } from "../../packages/graph-core/src/interchange";
import {
  getExportMetrics,
  graphPrintFacts,
} from "../../packages/graph-core/src/svg";
import { printRasterSize } from "../../packages/graph-core/src/png-bytes";
import { Downloads } from "./downloads";
import type { DownloadFormat } from "./downloads";
import { RasterQueue } from "./raster";
import { TrafficLimits, clientAddress, type QuotaStore } from "./limits";
import { RatioDownloads } from "./ratio-downloads";
import { ratioTools } from "./ratio-table-tools";
import { ValueDownloads } from "./value-downloads";
import { valueGraphTools } from "./value-graph-tools";
import { WorksheetDownloads, worksheetTools } from "./worksheet-tools";
import { engineTools } from "./engine-tools";
import type { DocumentStore } from "./document-store";
import { ResourceDownloads } from "./resource-downloads";
import { resourceTools, type NewSource } from "./resource-tools";
import { diagramTools, type ResultBuilder } from "./diagram-tools";
import { prepareDiagram } from "./diagram-source";
import { FAMILIES, type DiagramKind } from "../../packages/diagram-core/src/registry";
import type { RatioEnvelope } from "../../packages/ratio-table-core/src/schema";
import type { ValueEnvelope } from "../../packages/value-graph-core/src/schema";
import { BundleDownloads } from "./bundle-downloads";
import { diagramOutputTools } from "./diagram-output-tools";
import { PRINT_INSTRUCTIONS } from "./placement";
import { RatioError, RATIO_RENDERER_VERSION } from "../../packages/ratio-table-core/src/interchange";
import { RENDERER_VERSION as valueVersion } from "../../packages/value-graph-core/src/schema";
import { RENDERER_VERSION as cuboidVersion } from "../../packages/cuboid-core/src/index";
import { RENDERER_VERSION as numberLineVersion } from "../../packages/number-line-core/src/index";
import { RENDERER_VERSION as vennVersion } from "../../packages/venn-core/src/index";
import { RENDERER_VERSION as barVersion } from "../../packages/bar-model-core/src/v3";
import { RENDERER_VERSION as algebraVersion } from "../../packages/algebra-grid-core/src/index";
import { RENDERER_VERSION as chartVersion } from "../../packages/chart-core/src/index";
import { RENDERER_VERSION as treeVersion } from "../../packages/probability-tree-core/src/index";
import { RENDERER_VERSION as triangleVersion } from "../../packages/triangle-core/src/model";
import { RENDERER_VERSION as frequencyTreeVersion } from "../../packages/frequency-tree-core/src/index";
import { RENDERER_VERSION as twoWayTableVersion } from "../../packages/two-way-table-core/src/index";
import { RENDERER_VERSION as constructionVersion } from "../../packages/construction-core/src/index";
import { RENDERER_VERSION as elevationsVersion } from "../../packages/elevation-core/src/index";
import { tidySvgRoot } from "../../packages/envelope-core/src/svg-root";

/** What every client reads first; family detail lives in diagram_capabilities. */
export const SERVER_INSTRUCTIONS =
  "Create and revise MathsDock teaching diagrams and A3 worksheets. Families: coordinate graphs, ratio tables, value tables with graphs, cuboids, number lines, Venn diagrams, algebra grids and tiles, bar models, statistical charts (bar, line, pie, pictogram, scatter, histogram, frequency polygon, cumulative frequency, box plot, stem-and-leaf, time series), probability, frequency and factor trees, spinners, dice and bags, UK coins and notes, ten frames and number tracks, function machines, bubble method, written methods, triangles, two-way tables, sample spaces, true-size constructions and maps (loci, bearings, coasts), plans and elevations, 3D nets, 3D solids (prisms, pyramids, cylinders, cones, spheres), angle facts, area and perimeter shapes, and geometry figures (circle theorems, similar/congruent shapes). Call diagram_capabilities {kind} before the first create_diagram or revise_diagram of a family, and follow its createGuide, reviseGuide and schemas. Revise with the exact returned envelope and its contentHash as baseHash. Preserve pupil blanks, answer lines, hidden answers and zero as distinct states. Do not fill pupil answers, calculate, reveal answers or show worked solutions unless the user explicitly asks. Keep unchanged settings and objects on revisions. For a finished A3 worksheet (PRODUCE) call create_worksheet with the whole document and report its layout issues. Take questions from question_engine where a family exists. Show the returned preview and real download or editor links; never claim a file was saved before that. Explain warnings and unsupported asks. Do not silently redraw. Graphs: leave equationVisible false unless asked to show the equation. Bar models keep one shared unit width; labels never set widths. Every bar model has horizontal working fractions and 12 mm above/3 mm below handwriting space. Do not use computer use to draw diagrams. If SVG download is blocked, get_diagram_svg returns it in checked chunks; check byte count and checksum.";
export interface ServiceOptions {
  buildId?: string;
  publicUrl: string;
  editorUrl: string;
  keys: Record<string, string>;
  activeKey: string;
  workerFile?: string;
  fontRoot?: string;
  /** Worksheet text fonts; defaults to assets/resource-fonts. */
  textFontRoot?: string;
  renderTimeoutMs?: number;
  dailyBytes?: number;
  /** Keeps the daily served-byte total across sleeps and restarts. */
  quotaStore?: QuotaStore;
  /** Keeps documents too large for a link (whole booklets). Defaults to memory. */
  documentStore?: DocumentStore;
  /** Rate-limit on the host edge's X-Forwarded-For address instead of the socket. */
  trustForwardedFor?: boolean;
  onQuotaStoreError?: (message: string) => void;
  log?: (entry: {
    requestId: string;
    status: number;
    durationMs: number;
    bytes: number;
  }) => void;
}
function validateBase(base: string) {
  const url = new URL(base);
  if (
    url.protocol !== "https:" &&
    !(
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
  )
    throw Error("Use HTTPS for a public service.");
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw Error("The service URL must be a clean origin.");
  return url;
}
export function graphService(options: ServiceOptions) {
  const base = validateBase(options.publicUrl);
  const editorBase = new URL(options.editorUrl);
  if (
    editorBase.username ||
    editorBase.password ||
    (editorBase.protocol !== "https:" &&
      !(
        editorBase.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(editorBase.hostname)
      ))
  )
    throw Error("Use an HTTPS or local loopback graph editor URL.");
  const downloads = new Downloads(base.href, options.keys, options.activeKey);
  const raster = new RasterQueue(
    options.workerFile ?? resolve("service-dist/raster-worker.js"),
    options.fontRoot ?? resolve("assets/graph-fonts"),
    options.renderTimeoutMs,
    options.textFontRoot ?? resolve("assets/resource-fonts"),
  );
  const limits = new TrafficLimits(options.dailyBytes, {
    store: options.quotaStore,
    onStoreError: options.onQuotaStoreError,
  });
  const ratioDownloads = new RatioDownloads(base.href, options.keys, options.activeKey);
  const ratios = ratioTools(raster, ratioDownloads, limits, options.editorUrl);
  const valueDownloads = new ValueDownloads(base.href, options.keys, options.activeKey);
  const values = valueGraphTools(raster, valueDownloads, limits, options.editorUrl);
  const resourceDownloads = new ResourceDownloads(base.href, options.keys, options.activeKey);
  const resources = resourceTools(raster, resourceDownloads, limits, options.editorUrl);
  const worksheetDownloads = new WorksheetDownloads(base.href, options.keys, options.activeKey, options.documentStore);
  const worksheets = worksheetTools(raster, worksheetDownloads, limits);
  const engine = engineTools();
  const artifacts = async (
    envelope: GraphEnvelope,
    format: DownloadFormat,
    signal?: AbortSignal,
    view: "pupil" | "answer" = "pupil",
  ) => {
    const document = documentFromEnvelope(envelope),
      svg = FAMILIES.graph.svg(envelope, view),
      metrics = copyMetrics(svg, getExportMetrics(document));
    if (format === "json")
      return {
        body: Buffer.from(JSON.stringify(envelope, null, 2)),
        type: "application/json",
      };
    const size =
      format === "svg"
        ? {
            width: 1200,
            height: Math.round((1200 * metrics.height) / metrics.width),
          }
        : printRasterSize(metrics.widthCm, metrics.heightCm);
    const rendered = await raster.render(
      svg,
      size.width,
      size.height,
      format === "png",
      format === "svg",
      signal,
    );
    return {
      body:
        format === "svg"
          ? Buffer.from(tidySvgRoot(rendered.svg!))
          : Buffer.from(rendered.png!),
      type: format === "svg" ? "image/svg+xml" : "image/png",
    };
  };
  const bundles = new BundleDownloads(base.href, options.keys, options.activeKey);
  const diagramOutputs = diagramOutputTools(raster, bundles, limits, (source, format, signal) => {
    switch (source.kind) {
      case "graph": return artifacts(source.envelope, format, signal, source.outputView);
      case "ratio-table": return ratios.artifacts(source.envelope, format, signal, source.outputView);
      case "value-graph": return values.artifacts(source.envelope, format, signal);
      case "cuboids": case "number-line": case "venn": case "algebra-grid": case "bar-model": case "charts": case "probability-tree": case "frequency-tree": case "two-way-table": case "sample-space": case "factor-tree": case "function-machine": case "bubble-method": case "probability-objects": case "money": case "early-number": case "fraction-shapes": case "patterns": case "calculator-display": case "measures": case "algebra-tiles": case "nets": case "written-method": case "triangle": case "construction": case "map": case "elevations": case "angles": case "area": case "figures": case "solids": return resources.artifacts(source, format, signal);
    }
  });
  const resource: ResultBuilder = (s, signal) => resources.result(s as NewSource, signal);
  const diagrams = diagramTools({
    graph: (s, signal) => result(s.envelope as GraphEnvelope, signal, "outputView" in s ? s.outputView : undefined),
    "ratio-table": (s, signal) => ratios.result(s.envelope as RatioEnvelope, signal, "outputView" in s ? s.outputView : undefined),
    "value-graph": (s, signal) => values.result(s.envelope as ValueEnvelope, signal),
    cuboids: resource, "number-line": resource, venn: resource, "algebra-grid": resource,
    "bar-model": resource, charts: resource, "probability-tree": resource, "frequency-tree": resource, "two-way-table": resource, "factor-tree": resource, "function-machine": resource, "bubble-method": resource, "probability-objects": resource, money: resource, "early-number": resource, "fraction-shapes": resource, patterns: resource, "calculator-display": resource, measures: resource, "algebra-tiles": resource, nets: resource, "written-method": resource, "sample-space": resource, triangle: resource, construction: resource, map: resource, elevations: resource, angles: resource, area: resource, figures: resource, solids: resource,
  } satisfies Record<DiagramKind, ResultBuilder>, (s, signal) => prepareDiagram(s, raster, signal));
  async function result(raw: GraphEnvelope, signal?: AbortSignal, view: "pupil" | "answer" = "pupil") {
    // Imported human graphs acquire the explicit portable profile on the server.
    const { envelope, converted } = portableEnvelope(raw);
    const document = documentFromEnvelope(envelope),
      metrics = copyMetrics(FAMILIES.graph.svg(envelope, view), getExportMetrics(document));
    // Generate and independently verify the print artifact before advertising it.
    const printFile = await artifacts(envelope, "png", signal, view);
    const width = Math.min(
      1200,
      Math.floor(Math.sqrt((2_000_000 * metrics.width) / metrics.height)),
    );
    const height = Math.round((width * metrics.height) / metrics.width);
    const preview = await raster.render(
      FAMILIES.graph.svg(envelope, view),
      width,
      height,
      false,
      false,
      signal,
    );
    const content: ContentBlock[] = [];
    const description = describeGraph(envelope),
      hash = await graphHash(envelope);
    const warnings = graphWarnings(envelope);
    if (converted)
      warnings.unshift(PORTABLE_NOTE);
    const links: Partial<
      Record<DownloadFormat, { url: string; expiresAt: string }>
    > = {};
    for (const format of ["svg", "png", "json"] as const) {
      try {
        links[format] = downloads.link(envelope, format, Date.now(), view);
      } catch (error) {
        if (!(error instanceof GraphError) || error.code !== "size_limit")
          throw error;
        const file =
          format === "png"
            ? printFile
            : await artifacts(envelope, format, signal, view);
        limits.output(file.body.length);
        content.push({
          type: "resource",
          resource: {
            uri: `graph://${hash}/maths-graph${view === "answer" && format !== "json" ? "-answers" : ""}.${format}`,
            mimeType: file.type,
            ...(format === "png"
              ? { blob: file.body.toString("base64") }
              : { text: file.body.toString("utf8") }),
          },
        });
        warnings.push(
          `${format.toUpperCase()} is included as file content because its download link would be too long.`,
        );
      }
    }
    let editorUrl: string | null = null;
    try {
      editorUrl = editorLink(envelope, options.editorUrl);
    } catch {
      warnings.push(
        "The graph is too large for an editor link. Open its editable JSON file instead.",
      );
    }
    limits.output(preview.png!.byteLength);
    content.unshift(
      { type: "text", text: description },
      {
        type: "image",
        data: Buffer.from(preview.png!).toString("base64"),
        mimeType: "image/png",
      },
    );
    return {
      structuredContent: {
        printGuidance: graphPrintFacts(document, view),
        ...(view === "answer" ? { outputView: view } : {}),
        envelope,
        contentHash: hash,
        rendererVersion: RENDERER_VERSION,
        description,
        warnings,
        downloads: links,
        editorUrl,
        physicalSizeCm: { width: metrics.widthCm, height: metrics.heightCm },
        printRaster: printRasterSize(metrics.widthCm, metrics.heightCm),
        printDpi: 600,
        printVerified: true as const,
      },
      content: [...content, { type: "text" as const, text: PRINT_INSTRUCTIONS }],
    };
  }
  function mcp(connectionSignal: AbortSignal) {
    const server = new MathsDockMcpServer(
      { name: "Maths Booklet Tools", version: serverVersion(servicePackage.version, options.buildId) },
      {
        instructions: SERVER_INSTRUCTIONS,
      },
    );
    diagrams.register(server, connectionSignal);
    diagramOutputs.register(server, connectionSignal);
    worksheets.register(server, connectionSignal);
    engine.register(server);
    return server;
  }
  const service = createServer({ maxHeaderSize: 16 * 1024 }, async (req, res) => {
    const started = Date.now(),
      requestId = randomUUID();
    let bytes = 0;
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Request-ID", requestId);
    res.once("finish", () =>
      options.log?.({
        requestId,
        status: res.statusCode,
        durationMs: Date.now() - started,
        bytes,
      }),
    );
    const send = (status: number, value: unknown) => {
      const text = JSON.stringify(value);
      bytes = Buffer.byteLength(text);
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(text);
    };
    try {
      if (req.headers.host !== base.host)
        throw new GraphError(
          "invalid_host",
          "Use the configured service hostname.",
        );
      if (req.headers.origin && req.headers.origin !== base.origin)
        throw new GraphError("invalid_origin", "This origin is not allowed.");
      if ((req.url?.length ?? 0) > 8192)
        throw new GraphError("size_limit", "The URL is too long.");
      const url = new URL(req.url ?? "/", base);
      if (req.method === "GET" && url.pathname === "/healthz") {
        send(200, {
          ok: true,
          rendererVersion: RENDERER_VERSION,
          ratioRendererVersion: RATIO_RENDERER_VERSION,
          valueGraphRendererVersion: valueVersion,
          cuboidRendererVersions: [cuboidVersion],
          numberLineRendererVersion: numberLineVersion,
          vennRendererVersions: [vennVersion],
          barModelRendererVersions: [barVersion],
          algebraGridRendererVersion: algebraVersion,
          chartRendererVersion: chartVersion,
          probabilityTreeRendererVersion: treeVersion,
          triangleRendererVersions: [triangleVersion],
          frequencyTreeRendererVersion: frequencyTreeVersion,
          twoWayTableRendererVersion: twoWayTableVersion,
          constructionRendererVersion: constructionVersion,
          elevationsRendererVersion: elevationsVersion,
          buildId: options.buildId ?? "development",
        });
        return;
      }
      limits.request(clientAddress(req, options.trustForwardedFor ?? false));
      if (req.method === "GET" && url.pathname === "/resource/download") {
        const {source, format} = resourceDownloads.verify(url);
        if (source.kind !== "cuboids" && source.kind !== "number-line" && source.kind !== "venn" && source.kind !== "algebra-grid" && source.kind !== "bar-model" && source.kind !== "charts" && source.kind !== "probability-tree" && source.kind !== "frequency-tree" && source.kind !== "two-way-table" && source.kind !== "factor-tree" && source.kind !== "written-method" && source.kind !== "function-machine" && source.kind !== "bubble-method" && source.kind !== "probability-objects" && source.kind !== "money" && source.kind !== "early-number" && source.kind !== "fraction-shapes" && source.kind !== "patterns" && source.kind !== "calculator-display" && source.kind !== "measures" && source.kind !== "algebra-tiles" && source.kind !== "nets" && source.kind !== "sample-space" && source.kind !== "triangle" && source.kind !== "construction" && source.kind !== "map" && source.kind !== "elevations" && source.kind !== "angles" && source.kind !== "area" && source.kind !== "figures" && source.kind !== "solids") throw new GraphError("invalid_download", "Use the original download route for this resource.");
        const abort = new AbortController();
        res.once("close", () => {if (!res.writableFinished) abort.abort();});
        const file = await resources.artifacts(source, format, abort.signal);
        limits.output(file.body.length); bytes = file.body.length;
        res.writeHead(200, {"Content-Type":file.type,"Content-Disposition":`attachment; filename="mathsdock-${source.kind}.${format}"`,"Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox"});
        res.end(file.body); return;
      }
      if (req.method === "GET" && url.pathname === "/worksheet/download") {
        const { resource, format, view, numbering } = await worksheetDownloads.verify(url);
        const abort = new AbortController();
        res.once("close", () => { if (!res.writableFinished) abort.abort(); });
        const file = await worksheets.artifacts(resource, format, view, abort.signal, numbering);
        limits.output(file.body.length); bytes = file.body.length;
        const ascii = file.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
        res.writeHead(200, { "Content-Type": file.type,
          "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
          "Content-Security-Policy": "default-src 'none'; sandbox" });
        res.end(file.body); return;
      }
      if (req.method === "GET" && url.pathname === "/diagram-bundle/download") {
        const source = bundles.verify(url);
        const abort = new AbortController();
        res.once("close", () => { if (!res.writableFinished) abort.abort(); });
        const file = await diagramOutputs.bundle(source, abort.signal);
        limits.output(file.body.length); bytes = file.body.length;
        res.writeHead(200, { "Content-Type": file.type,
          "Content-Disposition": 'attachment; filename="mathsdock-diagram.zip"',
          "Content-Security-Policy": "default-src 'none'; sandbox" });
        res.end(file.body); return;
      }
      if (req.method === "GET" && url.pathname === "/value-graph/download") {
        const { envelope, format } = valueDownloads.verify(url);
        const abort = new AbortController();
        res.once("close", () => { if (!res.writableFinished) abort.abort(); });
        const file = await values.artifacts(envelope, format, abort.signal);
        limits.output(file.body.length); bytes = file.body.length;
        res.writeHead(200, { "Content-Type": file.type,
          "Content-Disposition": `attachment; filename="mathsdock-values-and-graph.${format}"`,
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
        res.end(file.body); return;
      }
      if (req.method === "GET" && url.pathname === "/ratio-table/download") {
        const { envelope, format, view } = ratioDownloads.verify(url);
        const abort = new AbortController();
        res.once("close", () => { if (!res.writableFinished) abort.abort(); });
        const file = await ratios.artifacts(envelope, format, abort.signal, view);
        limits.output(file.body.length); bytes = file.body.length;
        res.writeHead(200, {
          "Content-Type": file.type,
          "Content-Disposition": `attachment; filename="maths-ratio-table${view === "answer" ? "-answers" : ""}.${format}"`,
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        });
        res.end(file.body); return;
      }
      if (req.method === "GET" && url.pathname === "/download") {
        const { envelope, format, view } = downloads.verify(url);
        const abort = new AbortController();
        res.once("close", () => {
          if (!res.writableFinished) abort.abort();
        });
        const file = await artifacts(envelope, format, abort.signal, view);
        limits.output(file.body.length);
        bytes = file.body.length;
        res.writeHead(200, {
          "Content-Type": file.type,
          "Content-Disposition": `attachment; filename="maths-graph${view === "answer" ? "-answers" : ""}.${format}"`,
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        });
        res.end(file.body);
        return;
      }
      if (url.pathname === "/mcp" && req.method === "POST") {
        const body = await readBody(req);
        if (Array.isArray(body))
          throw new GraphError(
            "invalid_graph",
            "Send one MCP message per request.",
          );
        const connection = new AbortController();
        req.once("aborted", () => connection.abort());
        const server = mcp(connection.signal),
          transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
            enableDnsRebindingProtection: true,
            allowedHosts: [base.host],
            allowedOrigins: [base.origin],
          });
        res.once("close", () => {
          if (!res.writableFinished) connection.abort();
          void transport.close();
          void server.close();
        });
        await server.connect(transport);
        await transport.handleRequest(req, res, body);
        return;
      }
      if (url.pathname === "/mcp") {
        res.setHeader("Allow", "POST");
        send(405, { error: "method_not_allowed" });
        return;
      }
      send(404, { error: "not_found" });
    } catch (error) {
      if (res.headersSent) {
        res.end();
        return;
      }
      const code = error instanceof GraphError || error instanceof RatioError ? error.code : "invalid_request";
      const status =
        code === "rate_limited"
          ? 429
          : code === "busy"
            ? 503
            : code === "expired_download"
              ? 410
              : code === "render_timeout"
                ? 504
                : 400;
      if (status === 429) res.setHeader("Retry-After", "60");
      send(status, {
        error: code,
        message:
          error instanceof GraphError || error instanceof RatioError
            ? error.message
            : "The request could not be processed.",
      });
    }
  });
  /** Saves the daily served-byte total; call before the process exits. */
  return Object.assign(service, { flushQuota: () => limits.flush() });
}
/** One MCP message is at most 64 KiB, except a create_booklet call, which carries a whole unit
 * booklet and may be up to 512 KiB. Diagram families keep their own smaller limits inside. */
export const MAX_MCP_BODY_BYTES = 512 * 1024;
const LARGE_BODY_TOOLS = new Set(["create_booklet"]);
async function readBody(req: IncomingMessage): Promise<unknown> {
  if (!req.headers["content-type"]?.startsWith("application/json"))
    throw new GraphError("invalid_request", "Use application/json.");
  let size = 0;
  const parts: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_MCP_BODY_BYTES)
      throw new GraphError("size_limit", "The request exceeds 512 KiB.");
    parts.push(Buffer.from(chunk));
  }
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    throw new GraphError("invalid_request", "The JSON request cannot be read.");
  }
  if (size > MAX_REQUEST_BYTES) {
    const m = body as { method?: unknown; params?: { name?: unknown } } | null;
    const large = m && typeof m === "object" && m.method === "tools/call" && typeof m.params?.name === "string" && LARGE_BODY_TOOLS.has(m.params.name);
    if (!large) throw new GraphError("size_limit", "The request exceeds 64 KiB.");
  }
  return body;
}
