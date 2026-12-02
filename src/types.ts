/**
 * Type at a specific path in an object.
 *
 * Not implemented as a path-inferring type: it currently resolves to `any`
 * (which is also what `get()` returns). Kept for backwards compatibility.
 */
export type PathValue<_T, _P> = any;

/**
 * Plugin interface for extending kernel functionality.
 *
 * @typeParam TContext - Shared context type between plugins
 */
export interface Plugin<TContext = unknown> {
  /** Unique plugin identifier (kebab-case) */
  name: string;

  /** Semantic version (e.g., "1.0.0") */
  version: string;

  /** Other plugins this plugin depends on */
  dependencies?: string[];

  /**
   * Called when plugin is registered.
   * @param kernel - The kernel instance
   */
  install(kernel: any): void;

  /**
   * Called by `kernel.init()` in dependency order. May return a promise,
   * which is awaited (its value is ignored).
   * @param context - Shared context object
   */
  onInit?(context: TContext): unknown;

  /**
   * Called when the plugin is unregistered or the kernel is destroyed.
   * May return a promise, which is awaited (its value is ignored).
   */
  onDestroy?(): unknown;

  /**
   * Called on error in this plugin.
   * @param error - The error that occurred
   */
  onError?(error: Error): void;
}

/**
 * Options for get() function.
 */
export interface GetOptions {
  /**
   * Enable strict mode - throws on invalid paths.
   * @default false
   */
  strict?: boolean;
}

/**
 * Options for merge() function.
 */
export interface MergeOptions {
  /**
   * Filter dangerous keys (__proto__, constructor, prototype).
   * @default true
   */
  filterPrototype?: boolean;
}

/**
 * Options for debounce() function.
 */
export interface DebounceOptions {
  /**
   * Invoke on leading edge of timeout.
   * @default false
   */
  leading?: boolean;

  /**
   * Invoke on trailing edge of timeout.
   * @default true
   */
  trailing?: boolean;

  /**
   * Maximum time to wait.
   * @default undefined
   */
  maxWait?: number;
}

/**
 * Options for throttle() function.
 */
export interface ThrottleOptions {
  /**
   * Invoke on leading edge of timeout.
   * @default true
   */
  leading?: boolean;

  /**
   * Invoke on trailing edge of timeout.
   * @default true
   */
  trailing?: boolean;
}

/**
 * Options for retry() function.
 */
export interface RetryOptions<T = any> {
  /**
   * Total number of attempts, including the first call
   * (`attempts: 3` means at most 2 retries). Must be an integer >= 1;
   * anything else makes `retry()` reject with a `RangeError`.
   * @default 3
   */
  attempts?: number;

  /**
   * Delay between retries in ms.
   * @default 1000
   */
  delay?: number;

  /**
   * Backoff strategy.
   * @default 'exponential'
   */
  backoff?: 'linear' | 'exponential' | 'none';

  /**
   * Condition to retry.
   * @default () => true
   */
  retryIf?: (error: Error) => boolean;

  /**
   * Function to retry.
   */
  fn: () => Promise<T>;
}

/**
 * Result object for diff() function.
 */
/**
 * A changed value reported by diff(): the old and the new value.
 */
export interface DiffChange {
  from: any;
  to: any;
}

/**
 * Map of changes reported by diff(). A nested plain object or array whose only
 * differences are changed values is reported as a nested DiffChangeMap instead
 * of a DiffChange, so each entry must be narrowed before reading `from`/`to`:
 *
 * ```typescript
 * const entry = diff(a, b).changed.user;
 * if ('from' in entry && 'to' in entry) {
 *   // leaf change: entry.from, entry.to
 * } else {
 *   // nested map: entry.age, ...
 * }
 * ```
 */
export interface DiffChangeMap {
  [key: string]: DiffChange | DiffChangeMap;
}

export interface DiffResult {
  /** Values that changed; nested value-only changes are nested maps */
  changed: DiffChangeMap;

  /** Values that were added */
  added: Record<string, any>;

  /** Values that were removed */
  removed: Record<string, any>;
}

/**
 * Path type for object property access with autocomplete.
 *
 * Recursively generates string literal types for all possible paths in an object.
 * Supports both dot notation and array notation.
 */
export type Path<T> = T extends object
  ? {
      [K in keyof T]: K extends string
        ? T[K] extends object
          ? `${K}.${Path<T[K]>}` | K
          : K
        : never;
    }[keyof T]
  : never;
