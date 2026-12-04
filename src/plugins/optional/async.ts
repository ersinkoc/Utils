import { type DebounceOptions, type RetryOptions, type ThrottleOptions } from '../../types.js';
import { TimeoutError, MaxRetriesExceededError } from '../../errors.js';

export interface DebouncedFunction<T extends (...args: any[]) => any> {
  /** Calls `fn` (now or later) and returns the result of the most recent invocation. */
  (...args: Parameters<T>): ReturnType<T>;
  /** Cancel a pending trailing call. */
  cancel: () => void;
  /** Run a pending trailing call immediately and return its result. */
  flush: () => ReturnType<T>;
  /** True while a call is scheduled. */
  pending: () => boolean;
}

/**
 * Debounce function execution.
 *
 * Delays function execution until after `wait` milliseconds have elapsed
 * since the last time the debounced function was invoked.
 *
 * @param fn - Function to debounce
 * @param wait - Wait time in milliseconds
 * @param options - Debounce options
 * @returns Debounced function with control methods
 *
 * @example Basic usage
 * ```typescript
 * const debouncedSave = debounce(save, 300);
 * debouncedSave(data);
 * // save() will be called 300ms after last call
 * ```
 *
 * @example With control methods
 * ```typescript
 * const debouncedSave = debounce(save, 300);
 * debouncedSave(data);
 * debouncedSave.cancel(); // Cancel pending execution
 * debouncedSave.flush(); // Execute immediately
 * debouncedSave.pending(); // Check if pending
 * ```
 *
 * @example Leading edge
 * ```typescript
 * const debounced = debounce(fn, 300, { leading: true });
 * debounced(); // Executes immediately on first call
 * ```
 *
 * @example Maximum wait
 * ```typescript
 * // Runs at least once per second even if calls never pause for 300ms
 * const debounced = debounce(fn, 300, { maxWait: 1000 });
 * ```
 */
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  wait: number,
  options: DebounceOptions = {}
): DebouncedFunction<T> {
  return createDebounced(fn, wait, {
    leading: options.leading ?? false,
    trailing: options.trailing ?? true,
    maxWait: options.maxWait,
  });
}

/**
 * Shared implementation of debounce/throttle (lodash semantics, except that a
 * leading call never follows a trailing call within the same `wait`):
 * - the trailing call uses the latest arguments and only runs if the function
 *   was called again after a leading call;
 * - with `maxWait`, the function runs at least once every `maxWait` ms while calls keep coming;
 * - the wrapper returns the result of the most recent invocation.
 */
function createDebounced<T extends (...args: any[]) => any>(
  fn: T,
  wait: number,
  options: { leading: boolean; trailing: boolean; maxWait?: number }
): DebouncedFunction<T> {
  wait = Math.max(0, Number(wait) || 0);
  const { leading, trailing } = options;
  const maxing = options.maxWait !== undefined;
  const maxWait = maxing ? Math.max(Number(options.maxWait) || 0, wait) : 0;

  // Cancels the pending timer (startTimer: delays above 2^31-1 ms are chained).
  let cancelTimer: (() => void) | undefined;
  let lastArgs: Parameters<T> | undefined;
  let lastThis: any;
  let result: ReturnType<T>;
  let lastCallTime: number | undefined;
  let lastInvokeTime = 0;
  let hasInvoked = false;

  const invoke = (time: number): ReturnType<T> => {
    const args = lastArgs!;
    const thisArg = lastThis;
    lastArgs = undefined;
    lastThis = undefined;
    lastInvokeTime = time;
    hasInvoked = true;
    result = fn.apply(thisArg, args);
    return result;
  };

  const shouldInvoke = (time: number): boolean => {
    if (lastCallTime === undefined) return true;
    const sinceLastCall = time - lastCallTime;
    const sinceLastInvoke = time - lastInvokeTime;
    return sinceLastCall >= wait || sinceLastCall < 0 || (maxing && sinceLastInvoke >= maxWait);
  };

  const remainingWait = (time: number): number => {
    const waitLeft = wait - (time - lastCallTime!);
    return maxing ? Math.min(waitLeft, maxWait - (time - lastInvokeTime)) : waitLeft;
  };

  const trailingEdge = (time: number): ReturnType<T> => {
    cancelTimer = undefined;
    if (trailing && lastArgs) {
      return invoke(time);
    }
    lastArgs = undefined;
    lastThis = undefined;
    return result;
  };

  const timerExpired = (): void => {
    const time = Date.now();
    if (shouldInvoke(time)) {
      trailingEdge(time);
      return;
    }
    cancelTimer = startTimer(timerExpired, remainingWait(time));
  };

  const leadingEdge = (time: number): ReturnType<T> => {
    // A trailing call that just ran counts as the leading call of this window,
    // so the function never runs twice within `wait`.
    const recentlyInvoked = hasInvoked && time - lastInvokeTime < wait;
    if (!recentlyInvoked) {
      lastInvokeTime = time;
    }
    cancelTimer = startTimer(timerExpired, wait);
    return leading && !recentlyInvoked ? invoke(time) : result;
  };

  const debounced = function (this: any, ...args: Parameters<T>): ReturnType<T> {
    const time = Date.now();
    const isInvoking = shouldInvoke(time);

    lastArgs = args;
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- forwarded to fn
    lastThis = this;
    lastCallTime = time;

    if (isInvoking) {
      if (cancelTimer === undefined) {
        return leadingEdge(time);
      }
      if (maxing) {
        cancelTimer();
        cancelTimer = startTimer(timerExpired, wait);
        return invoke(time);
      }
    }
    if (cancelTimer === undefined) {
      cancelTimer = startTimer(timerExpired, wait);
    }
    return result;
  } as DebouncedFunction<T>;

  debounced.cancel = () => {
    cancelTimer?.();
    cancelTimer = undefined;
    lastArgs = undefined;
    lastThis = undefined;
    lastCallTime = undefined;
    lastInvokeTime = 0;
    hasInvoked = false;
  };

  debounced.flush = () => {
    if (cancelTimer === undefined) {
      return result;
    }
    cancelTimer();
    return trailingEdge(Date.now());
  };

  debounced.pending = () => cancelTimer !== undefined;

  return debounced;
}

/**
 * Throttle function execution.
 *
 * Ensures function is called at most once every `wait` milliseconds.
 * By default the first call runs immediately (`leading`) and the latest
 * arguments of later calls in the window run at its end (`trailing`).
 *
 * @param fn - Function to throttle
 * @param wait - Wait time in milliseconds
 * @param options - Throttle options
 * @returns Throttled function with control methods
 *
 * @example Basic usage
 * ```typescript
 * const throttledScroll = throttle(onScroll, 100);
 * window.addEventListener('scroll', throttledScroll);
 * // onScroll will be called at most once every 100ms
 * ```
 *
 * @example With control methods
 * ```typescript
 * const throttled = throttle(fn, 100);
 * throttled.cancel(); // Cancel pending execution
 * throttled.pending(); // Check if pending
 * ```
 */
export interface ThrottledFunction<T extends (...args: any[]) => any> {
  (...args: Parameters<T>): ReturnType<T>;
  /** Cancel a pending trailing call and reset the throttle window. */
  cancel: () => void;
  /** Run a pending trailing call immediately and return its result. */
  flush: () => ReturnType<T>;
  /** True while a trailing call is scheduled or the throttle window is open. */
  pending: () => boolean;
}

export function throttle<T extends (...args: any[]) => any>(
  fn: T,
  wait: number,
  options: ThrottleOptions = {}
): ThrottledFunction<T> {
  return createDebounced(fn, wait, {
    leading: options.leading ?? true,
    trailing: options.trailing ?? true,
    maxWait: wait,
  });
}

/**
 * Sleep for specified milliseconds.
 *
 * Returns a promise that resolves after the specified delay.
 *
 * @param ms - Milliseconds to sleep
 * @returns Promise that resolves after delay
 *
 * @example Basic usage
 * ```typescript
 * await sleep(1000); // Wait 1 second
 * console.log('Done!');
 * ```
 *
 * @example In async function
 * ```typescript
 * async function process() {
 *   console.log('Start');
 *   await sleep(1000);
 *   console.log('After 1 second');
 * }
 * ```
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    startTimer(resolve, ms);
  });
}

/** Longest delay `setTimeout` accepts; Node and browsers run longer ones after ~1 ms. */
const MAX_TIMER_DELAY = 2_147_483_647;

/**
 * `setTimeout` that honours delays longer than {@link MAX_TIMER_DELAY} by
 * chaining timers; `Infinity` never fires. Returns a function that cancels it.
 */
function startTimer(callback: () => void, ms: number): () => void {
  let id: ReturnType<typeof setTimeout> | undefined;
  const schedule = (remaining: number): void => {
    if (remaining <= MAX_TIMER_DELAY) {
      id = setTimeout(callback, remaining);
    } else if (remaining !== Infinity) {
      id = setTimeout(() => schedule(remaining - MAX_TIMER_DELAY), MAX_TIMER_DELAY);
    }
  };
  schedule(ms);
  return () => clearTimeout(id);
}

/**
 * Retry a function with exponential backoff.
 *
 * Retries the function until it succeeds or max attempts are reached.
 *
 * @param options - Retry options
 * @returns Promise with function result
 * @throws {RangeError} (as a rejection) if `attempts` is not an integer >= 1
 * @throws {MaxRetriesExceededError} once every attempt has failed
 *
 * @example Basic usage
 * ```typescript
 * const result = await retry({
 *   fn: async () => fetchData(),
 *   attempts: 3,
 *   delay: 1000,
 *   backoff: 'exponential'
 * });
 * ```
 *
 * @example With retry condition
 * ```typescript
 * const result = await retry({
 *   fn: async () => fetchData(),
 *   attempts: 5,
 *   retryIf: (error) => error.code === 'ECONNRESET'
 * });
 * ```
 *
 * @example Linear backoff
 * ```typescript
 * const result = await retry({
 *   fn: async () => fetchData(),
 *   attempts: 3,
 *   delay: 1000,
 *   backoff: 'linear'
 * });
 * // Up to 3 attempts in total: waits 1000ms after the first failure and
 * // 2000ms after the second (no wait after the last attempt)
 * ```
 */
export async function retry<T>(options: RetryOptions<T>): Promise<T> {
  const { fn, attempts = 3, delay = 1000, backoff = 'exponential', retryIf } = options;

  if (!Number.isInteger(attempts) || attempts < 1) {
    throw new RangeError(`retry: attempts must be an integer >= 1, got ${String(attempts)}`);
  }

  let lastError: Error | undefined;

  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (retryIf && !retryIf(lastError)) {
        throw lastError;
      }

      if (i < attempts - 1) {
        let waitTime = delay;

        if (backoff === 'exponential') {
          waitTime = delay * Math.pow(2, i);
        } else if (backoff === 'linear') {
          waitTime = delay * (i + 1);
        }

        await sleep(waitTime);
      }
    }
  }

  throw new MaxRetriesExceededError(attempts, lastError);
}

/**
 * Add timeout to a promise.
 *
 * Rejects with TimeoutError if promise doesn't resolve within specified time.
 *
 * @param promise - Promise to add timeout to
 * @param ms - Timeout in milliseconds
 * @returns Promise with timeout
 *
 * @example Basic usage
 * ```typescript
 * const data = await timeout(fetch('/api'), 5000);
 * // Throws TimeoutError if takes > 5 seconds
 * ```
 *
 * @example With error handling
 * ```typescript
 * try {
 *   const data = await timeout(fetch('/api'), 5000);
 * } catch (error) {
 *   if (error instanceof TimeoutError) {
 *     console.error('Request timed out');
 *   } else {
 *     console.error('Request failed:', error);
 *   }
 * }
 * ```
 */
export function timeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const cancel = startTimer(() => {
      reject(new TimeoutError(ms));
    }, ms);

    promise.then(
      (value) => {
        cancel();
        resolve(value);
      },
      (error: unknown) => {
        cancel();
        reject(error);
      }
    );
  });
}
