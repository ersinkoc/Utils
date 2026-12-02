/**
 * Internal helpers shared by the public modules. Not part of the public API.
 * @internal
 */

/** Keys that can reach or replace an object's prototype. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

export const hasOwn = (obj: object, key: PropertyKey): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

/**
 * Assign `obj[key] = value` as an own data property.
 *
 * Plain assignment of `"__proto__"` would replace the prototype of `obj`
 * instead of storing a value; this helper always stores data.
 */
export function assignOwn(obj: any, key: PropertyKey, value: unknown): void {
  if (key === '__proto__') {
    Object.defineProperty(obj, key, {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  } else {
    obj[key] = value;
  }
}

/** One segment of a parsed property path. */
export interface PathSegment {
  key: string;
  /** True when the segment was written as a numeric bracket index (`[0]`). */
  index: boolean;
}

/**
 * Parse a property path such as `a.b[0].c` or `a['b'].c`.
 *
 * Empty segments are ignored, so `a..b` is the same as `a.b`.
 */
export function parsePath(path: string | number): PathSegment[] {
  const segments: PathSegment[] = [];
  const source = String(path);
  const pattern = /\[\s*(?:'([^']*)'|"([^"]*)"|([^\]]*?))\s*\]|([^.[\]]+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const [, single, double, bare, dotted] = match;
    if (dotted !== undefined) {
      segments.push({ key: dotted, index: false });
    } else {
      const key = single ?? double ?? bare ?? '';
      if (key === '') continue;
      segments.push({
        key,
        index: single === undefined && double === undefined && /^\d+$/.test(key),
      });
    }
  }
  return segments;
}

/** True when any segment of the path is `__proto__`, `constructor` or `prototype`. */
export function hasUnsafeSegment(segments: readonly PathSegment[]): boolean {
  return segments.some((segment) => UNSAFE_KEYS.has(segment.key));
}
