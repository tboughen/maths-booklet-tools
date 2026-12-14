import { linkOpensTool, setToolPage } from "../site/routes";
import { decodeLinkHash, linkHash, LINK_PREFIX, MAX_LINK_LENGTH, type Envelope } from "../../packages/measure-core/src";

export { LINK_PREFIX };
export function measuresLink(envelope: Envelope, base: string): string {
  const url = new URL(base);
  setToolPage(url, "measures");
  url.hash = linkHash(envelope);
  if (url.href.length > MAX_LINK_LENGTH) throw Error("This diagram is too large for a link. Save an editable file instead.");
  return url.href;
}
export function parseMeasuresLink(href: string): Envelope {
  const url = new URL(href);
  if (href.length > MAX_LINK_LENGTH || !linkOpensTool(url, "measures"))
    throw Error("This is not a supported measures link. Open an editable file instead.");
  return decodeLinkHash(url.hash);
}
