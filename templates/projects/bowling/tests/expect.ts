import assert from "node:assert/strict";

/** The few checks these tests use, on top of Node's own assert. */
export function expect(actual: any) {
    const checks = (is: boolean) => {
        const check = (ok: boolean, text: string) => assert.equal(ok, is, `${JSON.stringify(actual)} ${is ? "is not" : "is"} ${text}`);
        const same = (expected: unknown) => {
            try { assert.deepEqual(actual, expected); return true; } catch { return false; }
        };
        return {
            toBe: (expected: unknown) => check(Object.is(actual, expected), String(expected)),
            toEqual: (expected: unknown) => check(same(expected), JSON.stringify(expected)),
            toMatchObject: (expected: Record<string, unknown>) => {
                for (const key of Object.keys(expected)) assert.deepEqual(actual[key], expected[key]);
            },
            toContain: (item: any) => check(actual.includes(item), `holding ${JSON.stringify(item)}`),
            toHaveLength: (length: number) => check(actual.length === length, `${length} long`),
            toBeNull: () => check(actual === null, "null"),
            toBeUndefined: () => check(actual === undefined, "undefined"),
            toBeDefined: () => check(actual !== undefined, "defined"),
            toBeTruthy: () => check(!!actual, "truthy"),
            toBeFalsy: () => check(!actual, "falsy"),
            toBeCloseTo: (expected: number, digits = 2) => check(Math.abs(actual - expected) < 10 ** -digits / 2, `about ${expected}`),
            toBeGreaterThan: (other: number) => check(actual > other, `greater than ${other}`),
            toBeGreaterThanOrEqual: (other: number) => check(actual >= other, `at least ${other}`),
            toBeLessThan: (other: number) => check(actual < other, `less than ${other}`),
            toBeLessThanOrEqual: (other: number) => check(actual <= other, `at most ${other}`),
        };
    };
    return { ...checks(true), not: checks(false) };
}
