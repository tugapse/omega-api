import { describe, it } from "node:test";
import { expect } from "./expect";
import { isOpen, levelNames, levelProgress, levelTitle, Progress, recordClear, totals } from "../Files/Scripts/rules/progress";
import { chainPoints, flagPoints } from "../Files/Scripts/rules/points";

const LEVELS = ["1-1 First", "1-2 Second", "2-1 Third"];

describe("progress", () => {
    it("finds the levels among the scenes, in order", () => {
        expect(levelNames(["Map", "2-1 Third", "1-2 Second", "Test", "1-1 First"])).toEqual(LEVELS);
        expect(levelTitle("1-2 Second")).toEqual({ world: 1, number: "1-2", title: "Second" });
        expect(levelTitle("Test").title).toBe("Test");
    });
    it("a finished level opens the next and keeps the best of every run", () => {
        let progress: Progress = {};
        expect(isOpen(progress, LEVELS, 0)).toBe(true);
        expect(isOpen(progress, LEVELS, 1)).toBe(false);
        progress = recordClear(progress, LEVELS[0], 5000, [true, false, false]);
        progress = recordClear(progress, LEVELS[0], 3000, [false, false, true]);
        expect(levelProgress(progress, LEVELS[0])).toEqual({ done: true, big: [true, false, true], best: 5000 });
        expect(isOpen(progress, LEVELS, 1)).toBe(true);
        expect(isOpen(progress, LEVELS, 2)).toBe(false);
        expect(totals(progress, LEVELS)).toEqual({ done: 1, big: 2, points: 5000 });
    });
    it("reads what was saved badly as nothing done", () => {
        expect(levelProgress({ a: { done: "yes", big: [1, true], best: -4 } } as unknown as Progress, "a")).toEqual({ done: false, big: [false, true, false], best: 0 });
    });
});

describe("points", () => {
    it("the flag pays for height, and a chain of stomps doubles up to 1000", () => {
        expect([0, 2.5, 4, 6.5, 8].map(flagPoints)).toEqual([100, 400, 800, 2000, 5000]);
        expect([0, 1, 2, 3, 4, 9].map(chainPoints)).toEqual([100, 200, 400, 800, 1000, 1000]);
    });
});
