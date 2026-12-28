/**
 * Facts the farm still has to confirm.
 *
 * Wrap them in `todo()` and they show on the page as a dashed tag, so nothing
 * invented can pass for a real detail. To fill one in, replace the whole
 * `todo("...")` call with a plain string.
 */
export type Todo = { readonly todo: string };
export type Fact = string | Todo;

export const todo = (label: string): Todo => ({ todo: label });

export const isTodo = (fact: Fact): fact is Todo => typeof fact !== "string";
