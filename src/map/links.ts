import { linkOpensTool, setToolPage } from "../site/routes";
import { decodeLinkHash, linkHash, LINK_PREFIX, MAX_LINK_LENGTH, type Envelope } from "../../packages/map-core/src";

export { LINK_PREFIX };
export function mapLink(envelope: Envelope, base: string): string {
  const url = new URL(base);
  setToolPage(url, "map");
  url.hash = linkHash(envelope);
  if (url.href.length > MAX_LINK_LENGTH) throw Error("This map is too large for a link. Save an editable file instead.");
  return url.href;
}
export function parseMapLink(href: string): Envelope {
  const url = new URL(href);
  if (href.length > MAX_LINK_LENGTH || !linkOpensTool(url, "map"))
    throw Error("This is not a supported map link. Open an editable file instead.");
  return decodeLinkHash(url.hash);
}
