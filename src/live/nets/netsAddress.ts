/**
 * The folding nets' address: `#nets=…`, the same envelope the Nets tool saves (packages/net-core), so a lesson's net
 * opens as printed. A broken link opens the cross net of a cube rather than an error on the board.
 */
import { create, decodeLinkHash, linkHash, newFace, validate, type Envelope } from "../../../packages/net-core/src/index";
import type { LiveAddress } from "../liveLinks";

export type NetsSetup = Envelope;

/** The cross net of a cube, one square a face: the net most lessons start from. */
export const startNet = (): Envelope => create({ type: "cube", net: 5, side: 1 });

/** One square, to build a net from. */
export function oneSquare(e: Envelope, netIndex = 0): Envelope {
  const n = structuredClone(e);
  const net = n.document.nets[netIndex];
  Object.assign(net, { faces: [newFace("f1", [[1, 1], [2, 1], [2, 2], [1, 2]])], vertices: [], edges: [], size: { across: 0, down: 0 } });
  return validate(n);
}

export const netsAddress: LiveAddress<NetsSetup> = {
  read: (_params, hash) => {
    if (hash.startsWith("#nets="))
      try {
        return decodeLinkHash(hash);
      } catch {
        // A broken link opens the starting net.
      }
    return startNet();
  },
  write: (e) => ({ query: "", hash: linkHash(e) }),
};
