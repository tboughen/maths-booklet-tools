/**
 * The chart field being typed in, if any (its id or label). The page makes the first change of a field's typing an
 * undo step and folds the rest into it, so one word or number typed is one undo step.
 */
export const fieldTyping: { key: string | null; count: number } = { key: null, count: 0 };
