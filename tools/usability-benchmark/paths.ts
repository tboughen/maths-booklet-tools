import { join, resolve } from "node:path";

/** Where the benchmark writes: USABILITY_BENCH_OUT, else test-results/usability-benchmark (git-ignored). */
export const outDir = () => resolve(process.env.USABILITY_BENCH_OUT || "test-results/usability-benchmark");
/** One JSON file per tool and screen size, written by e2e/usability/novice.bench.ts. */
export const rawDir = () => join(outDir(), "raw");
