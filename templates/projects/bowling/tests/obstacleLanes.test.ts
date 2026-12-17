import { describe, it } from "node:test";
import { expect } from "./expect";
import { MAX_LEVEL } from "../Files/Scripts/rules/arcade";
import { hasStraightPath, levelLayout, movingClear } from "../Files/Scripts/rules/obstacleLanes";

const levels = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

describe("obstacle lanes", () => {
    it("start clean and always leave a straight way to the pins", () => {
        expect(levelLayout(1)).toEqual([]);
        for (const level of levels) expect(hasStraightPath(levelLayout(level))).toBe(true);
    });

    it("are the same lane every time a level is played", () => {
        for (const level of levels) expect(levelLayout(level)).toEqual(levelLayout(level));
    });

    it("find a moment when a sliding bar is out of the way", () => {
        const bar = levelLayout(3).filter((o) => o.kind === "slider");
        const moments = Array.from({ length: 64 }, (_, i) => movingClear(bar, i * 0.05, 0, 0, 7.5));
        expect(moments.includes(true)).toBe(true);
        expect(moments.includes(false)).toBe(true);
    });
});
