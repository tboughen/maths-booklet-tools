/**
 * Every exam maker, one file per bank question: makers/<paper in lower case>/q<nn>.ts, each `export default` an
 * ExamMaker. Found by file name, so adding a question never edits a shared list.
 */
import type { ExamMaker } from "../maker";

const files = import.meta.glob<{ default: ExamMaker<unknown> }>("./*/q*.ts", { eager: true });

export const EXAM_MAKERS: readonly ExamMaker<unknown>[] = Object.values(files).map((m) => m.default);

export const examMaker = (question: string) => EXAM_MAKERS.find((m) => m.question === question);
