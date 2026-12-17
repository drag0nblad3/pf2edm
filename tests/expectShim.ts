// Minimal Jest-style expect over node:assert so tests run under node:test or bun.
import assert from 'node:assert/strict';

function matchers(actual: unknown, negate: boolean) {
  const check = (pass: boolean, message: string) => {
    if (pass === negate) assert.fail((negate ? 'Expected not: ' : 'Expected: ') + message);
  };
  const show = (v: unknown) => { try { return JSON.stringify(v); } catch { return String(v); } };
  const deepEqual = (a: unknown, b: unknown) => { try { assert.deepStrictEqual(a, b); return true; } catch { return false; } };
  return {
    toBe: (expected: unknown) => check(Object.is(actual, expected), `${show(actual)} to be ${show(expected)}`),
    toEqual: (expected: unknown) => check(deepEqual(actual, expected), `${show(actual)} to equal ${show(expected)}`),
    toBeDefined: () => check(actual !== undefined, `${show(actual)} to be defined`),
    toBeUndefined: () => check(actual === undefined, `${show(actual)} to be undefined`),
    toBeNull: () => check(actual === null, `${show(actual)} to be null`),
    toBeTruthy: () => check(Boolean(actual), `${show(actual)} to be truthy`),
    toBeGreaterThan: (n: number) => check((actual as number) > n, `${show(actual)} > ${n}`),
    toBeGreaterThanOrEqual: (n: number) => check((actual as number) >= n, `${show(actual)} >= ${n}`),
    toBeLessThan: (n: number) => check((actual as number) < n, `${show(actual)} < ${n}`),
    toBeLessThanOrEqual: (n: number) => check((actual as number) <= n, `${show(actual)} <= ${n}`),
    toContain: (item: unknown) => check(
      typeof actual === 'string' ? actual.includes(item as string) : Array.isArray(actual) && actual.some(v => Object.is(v, item)),
      `${show(actual)} to contain ${show(item)}`),
  };
}

export function expect(actual: unknown) {
  return Object.assign(matchers(actual, false), { not: matchers(actual, true) });
}
