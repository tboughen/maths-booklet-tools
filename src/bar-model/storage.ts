import * as c from "../../packages/bar-model-core/src/versioned";
import { houseModel } from "./house";
import { plainShapes } from "../../packages/bar-model-core/src/plain";
/** A new bar model opens on a finished plain example, not a blank bar (campaign change 3, NUM-03). */
export const firstModel = () => houseModel(plainShapes.find((s) => s.id === "sharing")!.make());
const houseFresh = firstModel;
export interface StorageRecord {
  storageVersion: 1;
  envelope: c.Envelope;
}
export interface Startup {
  envelope: c.Envelope;
  expected: string | null;
  recovery?: string;
  message: string;
}
export async function readStorage(
  storage: Pick<Storage, "getItem">,
  key: string,
): Promise<Startup> {
  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
    if (!raw) return { envelope: houseFresh(), expected: raw, message: "" };
    const record: unknown = JSON.parse(raw);
    if (
      !record ||
      typeof record !== "object" ||
      !("storageVersion" in record) ||
      record.storageVersion !== 1 ||
      !("envelope" in record)
    )
      throw Error("Unknown saved storage version.");
    return { envelope: c.validate((record as StorageRecord).envelope), expected: raw, message: "" };
  } catch (err) {
    return {
      envelope: houseFresh(),
      expected: raw,
      ...(raw !== null ? { recovery: raw } : {}),
      message:
        raw !== null
          ? `Saved work needs recovery: ${err instanceof Error ? err.message : String(err)}. Original bytes are protected.`
          : "Device storage is unavailable. Keep editing and save an editable file to retain your work.",
    };
  }
}
export function saveStorage(
  storage: Pick<Storage, "getItem" | "setItem">,
  key: string,
  expected: string | null,
  envelope: c.Envelope,
) {
  if (storage.getItem(key) !== expected)
    throw Error(
      "Another tab changed the saved model. Download both versions and choose before saving.",
    );
  const raw = JSON.stringify({
    storageVersion: 1,
    envelope: c.validate(envelope),
  } satisfies StorageRecord);
  storage.setItem(key, raw);
  return raw;
}
