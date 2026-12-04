import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { debounce, throttle, sleep, retry, timeout } from '../src/plugins/optional/async.js';
import { TimeoutError, MaxRetriesExceededError } from '../src/errors.js';

describe('Async Utilities', () => {
  describe('debounce', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should debounce function calls', async () => {
      const fn = vi.fn();
      const debounced = debounce(fn, 300);

      debounced();
      debounced();
      debounced();

      vi.advanceTimersByTime(300);
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should support cancel', () => {
      const fn = vi.fn();
      const debounced = debounce(fn, 300);

      debounced();
      debounced.cancel();

      vi.advanceTimersByTime(300);
      expect(fn).not.toHaveBeenCalled();
    });

    it('should support flush', () => {
      const fn = vi.fn(() => 'result');
      const debounced = debounce(fn, 300);

      debounced();
      const result = debounced.flush();

      expect(result).toBe('result');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should support pending', () => {
      const fn = vi.fn();
      const debounced = debounce(fn, 300);

      expect(debounced.pending()).toBe(false);

      debounced();
      expect(debounced.pending()).toBe(true);

      vi.advanceTimersByTime(300);
      expect(debounced.pending()).toBe(false);
    });

    it('should support leading edge', () => {
      const fn = vi.fn();
      const debounced = debounce(fn, 300, { leading: true });

      debounced();
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe('throttle', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should throttle function calls', () => {
      const fn = vi.fn();
      const throttled = throttle(fn, 100);

      throttled();
      throttled();
      throttled();

      expect(fn).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(100);
      throttled();
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should support cancel', () => {
      const fn = vi.fn();
      const throttled = throttle(fn, 100);

      throttled();
      throttled.cancel();

      vi.advanceTimersByTime(100);
      expect(fn).toHaveBeenCalledTimes(1); // First call executed
    });

    it('should support pending', () => {
      const fn = vi.fn();
      const throttled = throttle(fn, 100);

      expect(throttled.pending()).toBe(false);

      throttled();
      throttled(); // Triggers pending
      expect(throttled.pending()).toBe(true);

      vi.advanceTimersByTime(100);
      expect(throttled.pending()).toBe(false);
    });
  });

  describe('sleep', () => {
    it('should resolve after specified time', async () => {
      vi.useRealTimers();
      const start = Date.now();
      await sleep(100);
      const elapsed = Date.now() - start;
      // Node may fire a timer up to 1 ms early as measured by Date.now() (whole-ms clock)
      expect(elapsed).toBeGreaterThanOrEqual(99);
    });
  });

  describe('retry', () => {
    it('rejects attempts that are not an integer >= 1 without calling fn', async () => {
      vi.useRealTimers();
      const fn = vi.fn(async () => 'never');
      for (const attempts of [0, -1, 2.5, NaN, Infinity]) {
        await expect(retry({ fn, attempts, delay: 0 })).rejects.toThrow(
          new RangeError(`retry: attempts must be an integer >= 1, got ${attempts}`)
        );
      }
      expect(fn).not.toHaveBeenCalled();
      await expect(retry({ fn, attempts: 1 })).resolves.toBe('never');
    });

    it('should retry on failure', async () => {
      vi.useRealTimers();
      let attempts = 0;
      const fn = vi.fn(async () => {
        attempts++;
        if (attempts < 3) throw new Error('Failed');
        return 'success';
      });

      const result = await retry({ fn, attempts: 3, delay: 10, backoff: 'none' });
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should use exponential backoff', async () => {
      vi.useRealTimers();
      const fn = vi.fn(async () => {
        throw new Error('Failed');
      });

      const start = Date.now();
      await expect(retry({ fn, attempts: 3, delay: 100, backoff: 'exponential' })).rejects.toThrow(
        MaxRetriesExceededError
      );
      const elapsed = Date.now() - start;
      // Should wait 100ms + 200ms = 300ms minimum
      expect(elapsed).toBeGreaterThanOrEqual(300);
    });

    it('should use linear backoff', async () => {
      vi.useRealTimers();
      const fn = vi.fn(async () => {
        throw new Error('Failed');
      });

      const start = Date.now();
      await expect(retry({ fn, attempts: 3, delay: 100, backoff: 'linear' })).rejects.toThrow(
        MaxRetriesExceededError
      );
      const elapsed = Date.now() - start;
      // Should wait 100ms + 200ms = 300ms minimum
      expect(elapsed).toBeGreaterThanOrEqual(300);
    });

    it('should support retryIf condition', async () => {
      vi.useRealTimers();
      const retryableError = new Error('Retryable');
      (retryableError as any).code = 'ECONNRESET';

      const fn = vi.fn(async () => {
        throw retryableError;
      });

      // Should retry 3 times then throw MaxRetriesExceededError
      await expect(
        retry({ fn, attempts: 3, delay: 10, retryIf: (e) => (e as any).code === 'ECONNRESET' })
      ).rejects.toThrow(MaxRetriesExceededError);
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should throw MaxRetriesExceededError', async () => {
      vi.useRealTimers();
      const fn = vi.fn(async () => {
        throw new Error('Failed');
      });

      await expect(retry({ fn, attempts: 3, delay: 10, backoff: 'none' })).rejects.toThrow(
        MaxRetriesExceededError
      );
    });

    it('should not retry if retryIf returns false', async () => {
      vi.useRealTimers();
      const error = new Error('Non-retryable');
      const fn = vi.fn(async () => {
        throw error;
      });

      await expect(
        retry({
          fn,
          attempts: 5,
          delay: 10,
          retryIf: () => false,
        })
      ).rejects.toThrow(error);

      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe('timeout', () => {
    it('should resolve before timeout', async () => {
      vi.useRealTimers();
      const promise = Promise.resolve('success');
      const result = await timeout(promise, 1000);
      expect(result).toBe('success');
    });

    it('should throw TimeoutError after timeout', async () => {
      vi.useRealTimers();
      // A promise that never settles (a pending 1s timer here kept the Jest worker alive).
      const promise = new Promise(() => {});
      await expect(timeout(promise, 100)).rejects.toThrow(TimeoutError);
    });

    it('should propagate original error', async () => {
      vi.useRealTimers();
      const promise = Promise.reject(new Error('Original error'));
      await expect(timeout(promise, 1000)).rejects.toThrow('Original error');
    });

    it('waits the full delay above 2^31 - 1 ms and never times out for Infinity', async () => {
      // setTimeout runs such delays after ~1 ms (fake timers follow the same rule)
      vi.useFakeTimers();
      try {
        let state = 'pending';
        const day30 = 30 * 24 * 3600 * 1000;
        timeout(new Promise(() => {}), day30).catch(() => (state = 'timed out'));
        let infinite = 'pending';
        timeout(new Promise(() => {}), Infinity).catch(() => (infinite = 'timed out'));
        let slept = false;
        void sleep(3_000_000_000).then(() => (slept = true));

        await vi.advanceTimersByTimeAsync(5);
        expect([state, infinite, slept]).toEqual(['pending', 'pending', false]);
        await vi.advanceTimersByTimeAsync(3_000_000_000);
        expect([state, infinite, slept]).toEqual(['timed out', 'pending', true]);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
