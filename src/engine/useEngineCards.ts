import { useEffect, useState } from "react";

/** The question-engine card helpers, loaded on first use: the families are large, so no page loads them up front. */
export type EngineCards = typeof import("../../packages/resource-core/src/engine-cards");

let loading: Promise<EngineCards> | undefined;
export const loadEngineCards = (): Promise<EngineCards> => (loading ??= import("../../packages/resource-core/src/engine-cards").catch((e: unknown) => { loading = undefined; throw e; }));

/**
 * The engine helpers once `wanted` is true (a card the engine made is showing, or the picker opened); null until loaded.
 * After a failed load, `retry` tries again (a dropped connection, a new release).
 */
export function useEngineCards(wanted: boolean): { core: EngineCards | null; error: string; retry: () => void } {
  const [core, setCore] = useState<EngineCards | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!wanted || core) return;
    let live = true;
    loadEngineCards().then(
      (m) => { if (live) { setError(""); setCore(m); } },
      (e: unknown) => live && setError(`The question engine did not load: ${e instanceof Error ? e.message : String(e)}`),
    );
    return () => { live = false; };
  }, [wanted, core, attempt]);
  return { core, error, retry: () => { setError(""); setAttempt((n) => n + 1); } };
}
