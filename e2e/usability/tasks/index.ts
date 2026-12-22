import type { ToolId } from "../../../src/site/routes";
import type { ToolTask } from "./types";
import { numberTasks } from "./number";
import { algebraTasks } from "./algebra";
import { geometryTasks } from "./geometry";
import { statisticsTasks } from "./statistics";

/** One task per tool. A tool with no task is still measured on everything else. */
export const tasks: Partial<Record<ToolId, ToolTask>> = { ...numberTasks, ...algebraTasks, ...geometryTasks, ...statisticsTasks };
