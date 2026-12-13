// Plain-data trees (nested objects with number, string, boolean or null leaves) and the
// three operations tuning needs: overlay changes on defaults, take the difference back out,
// and clean up stored changes that no longer fit the defaults.

export type Leaf = number | string | boolean | null;
export interface Tree {
  readonly [key: string]: Leaf | Tree;
}
/** A path into a tree, e.g. ["rules", "weapons", "pistol", "damage"]. */
export type Path = readonly string[];

export const isTree = (v: unknown): v is Tree => typeof v === "object" && v !== null && !Array.isArray(v);
const isLeaf = (v: unknown): v is Leaf =>
  v === null || typeof v === "number" || typeof v === "string" || typeof v === "boolean";

/** Every leaf of a tree with its path, in key order. */
export function leaves(tree: Tree, prefix: Path = []): { path: Path; value: Leaf }[] {
  const out: { path: Path; value: Leaf }[] = [];
  for (const [k, v] of Object.entries(tree)) {
    if (isTree(v)) out.push(...leaves(v, [...prefix, k]));
    else out.push({ path: [...prefix, k], value: v });
  }
  return out;
}

export function getAt(tree: Tree, path: Path): Leaf | Tree | undefined {
  let cur: Leaf | Tree | undefined = tree;
  for (const k of path) {
    if (!isTree(cur)) return undefined;
    cur = cur[k];
  }
  return cur;
}

/** A copy of `tree` with the leaf at `path` set to `value`, creating branches as needed. */
export function setAt(tree: Tree, path: Path, value: Leaf): Tree {
  const [k, ...rest] = path;
  if (k === undefined) return tree;
  if (rest.length === 0) return { ...tree, [k]: value };
  const child = tree[k];
  return { ...tree, [k]: setAt(isTree(child) ? child : {}, rest, value) };
}

/** A copy of `tree` without the leaf at `path`; branches left empty are removed too. */
export function removeAt(tree: Tree, path: Path): Tree {
  const [k, ...rest] = path;
  if (k === undefined || !(k in tree)) return tree;
  const { [k]: child, ...others } = tree;
  if (rest.length === 0 || !isTree(child)) return others;
  const pruned = removeAt(child, rest);
  return Object.keys(pruned).length === 0 ? others : { ...others, [k]: pruned };
}

/**
 * `defaults` with every leaf in `overrides` laid over it. Only paths that exist in
 * `defaults` count; `overrides` should be sanitized first.
 */
export function overlay<T extends Tree>(defaults: T, overrides: Tree): T {
  const out: Record<string, Leaf | Tree> = { ...defaults };
  for (const [k, v] of Object.entries(overrides)) {
    const d = defaults[k];
    if (d === undefined) continue;
    out[k] = isTree(d) ? (isTree(v) ? overlay(d, v) : d) : isTree(v) ? d : v;
  }
  return out as T;
}

/** The leaves of `value` that differ from `defaults`, as a sparse tree. */
export function difference(defaults: Tree, value: Tree): Tree {
  let out: Tree = {};
  for (const { path, value: v } of leaves(value)) {
    if (getAt(defaults, path) !== v) out = setAt(out, path, v);
  }
  return out;
}

export function countLeaves(tree: Tree): number {
  return leaves(tree).length;
}

/**
 * Keeps the leaves of `raw` (untrusted: parsed JSON) that fit `defaults`: the path exists
 * there, the type matches, and `accept` agrees. Everything else is reported in `dropped`
 * as a dotted path with the reason.
 */
export function sanitize(
  defaults: Tree,
  raw: unknown,
  accept: (path: Path, value: Leaf, fallback: Leaf) => string | null,
): { kept: Tree; dropped: string[] } {
  const dropped: string[] = [];
  let kept: Tree = {};
  const walk = (node: unknown, path: Path): void => {
    const d = path.length === 0 ? defaults : getAt(defaults, path);
    const name = path.join(".") || "(root)";
    if (d === undefined) {
      dropped.push(`${name}: unknown setting`);
      return;
    }
    if (isTree(d)) {
      if (!isTree(node)) dropped.push(`${name}: expected a group of settings`);
      else for (const [k, v] of Object.entries(node)) walk(v, [...path, k]);
      return;
    }
    if (!isLeaf(node)) {
      dropped.push(`${name}: not a single value`);
      return;
    }
    // null and a string are interchangeable (an optional choice); otherwise types must match.
    const sameType = typeof node === typeof d || (node === null && typeof d === "string") || (d === null && typeof node === "string");
    if (!sameType) {
      dropped.push(`${name}: expected ${d === null ? "a choice" : typeof d}`);
      return;
    }
    const problem = accept(path, node, d);
    if (problem !== null) dropped.push(`${name}: ${problem}`);
    else if (node !== d) kept = setAt(kept, path, node);
  };
  walk(raw, []);
  return { kept, dropped };
}
