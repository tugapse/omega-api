import { describe, it } from "node:test";
import { expect } from "./expect";
import { gridOf } from "./textLevel";
import { makeBody, moveBody, STEP } from "../Files/Scripts/rules/body";
import { HERO_TUNING, HeroInput, HeroMotion, makeHero, NO_INPUT, stepHero } from "../Files/Scripts/rules/heroMotion";
import { TileGrid } from "../Files/Scripts/rules/TileGrid";
import { travelAt } from "../Files/Scripts/rules/platformMotion";
import { followHero, makeView } from "../Files/Scripts/rules/sideView";

const flat = () => gridOf([".".repeat(60), "#".repeat(60), "#".repeat(60)]);
const body = (x: number, y: number, vx = 0, vy = 0) => ({ ...makeBody(x, y, 0.7, 0.9), vx, vy });
const run = (hero: HeroMotion, grid: TileGrid, input: Partial<HeroInput>, seconds: number) => {
    for (let t = 0; t < seconds; t += STEP) stepHero(hero, { ...NO_INPUT, ...input }, grid);
};

describe("moving through the tiles", () => {
    it("lands once, and stays on the ground", () => {
        const grid = flat(), b = body(5, 4);
        let landed = 0;
        for (let i = 0; i < 240; i++) { b.vy -= 75 * STEP; if (moveBody(grid, b).landed) landed++; }
        expect(b.y).toBeCloseTo(2, 6);
        expect(landed).toBe(1);
    });
    it("stops at walls on both sides", () => {
        const grid = gridOf(["#.......#", "#.......#", "#########"]), b = body(4, 1, 8);
        for (let i = 0; i < 120; i++) moveBody(grid, b);
        expect(b.x + b.w / 2).toBeCloseTo(8, 6);
        b.vx = -8;
        for (let i = 0; i < 240; i++) moveBody(grid, b);
        expect(b.x - b.w / 2).toBeCloseTo(1, 6);
    });
    it("reports the block the head hits", () => {
        const grid = gridOf([".....", "..?..", ".....", ".....", "#####"]), b = body(2.5, 1, 0, 15);
        let bumped = null;
        for (let i = 0; i < 30 && !bumped; i++) bumped = moveBody(grid, b).bumped;
        expect(bumped).toEqual({ x: 2, y: 3 });
        expect(b.y + b.h).toBeCloseTo(3, 6);
    });
    it("slips past a corner it only clips", () => {
        const grid = gridOf([".....", "..#..", ".....", ".....", "#####"]), b = body(1.75, 1, 0, 15);
        let bumped = false;
        for (let i = 0; i < 40; i++) bumped = !!moveBody(grid, b).bumped || bumped;
        expect(bumped).toBe(false);
        expect(b.y).toBeGreaterThan(3);
    });
});

describe("the hero", () => {
    it("reaches its speeds, and stops", () => {
        const grid = flat(), hero = makeHero(1, 2);
        run(hero, grid, { right: true }, 1);
        expect(hero.body.vx).toBeCloseTo(HERO_TUNING.walk, 6);
        run(hero, grid, { right: true, run: true }, 1);
        expect(hero.body.vx).toBeCloseTo(HERO_TUNING.run, 6);
        run(hero, grid, {}, 1);
        expect(hero.body.vx).toBe(0);
    });
    it("jumps higher the longer the button is held", () => {
        const peak = (hold: number) => {
            const grid = flat(), hero = makeHero(5, 2);
            let top = 0;
            for (let i = 0; i < 240; i++) {
                stepHero(hero, { ...NO_INPUT, jump: i * STEP < hold, jumpPressed: i === 0 }, grid);
                top = Math.max(top, hero.body.y - 2);
            }
            return top;
        };
        expect(peak(STEP)).toBeGreaterThan(1.1);
        expect(peak(STEP)).toBeLessThan(1.8);
        expect(peak(1)).toBeGreaterThan(4);
        expect(peak(1)).toBeLessThan(4.6);
    });
    it("still jumps just after a ledge, but not long after", () => {
        const jumps = (late: number) => {
            const grid = gridOf(["...........", "###........", "###........"]), hero = makeHero(1.5, 2);
            hero.body.vx = HERO_TUNING.walk;
            let left = -1;
            for (let i = 0; i < 400; i++) {
                if (left < 0 && !hero.body.onGround) left = i * STEP;
                const press = left >= 0 && Math.abs(i * STEP - left - late) < STEP / 2;
                stepHero(hero, { ...NO_INPUT, right: true, jump: press, jumpPressed: press }, grid);
                if (hero.jumped) return true;
            }
            return false;
        };
        expect(jumps(0.06)).toBe(true);
        expect(jumps(0.2)).toBe(false);
    });
    it("keeps a press made just before landing, and cannot jump in the air", () => {
        const grid = flat(), hero = makeHero(5, 4);
        hero.body.onGround = false;
        let pressed = false, jumps = 0;
        for (let i = 0; i < 120; i++) {
            const press = !pressed && hero.body.vy < 0 && hero.body.y < 2.25;
            pressed ||= press;
            stepHero(hero, { ...NO_INPUT, jump: pressed, jumpPressed: press || (jumps > 0 && i % 10 === 0 && !hero.body.onGround) }, grid);
            if (hero.jumped) jumps++;
        }
        expect(jumps).toBe(1);
    });
});

describe("a travelling platform", () => {
    it("starts where it stands, and goes there and back", () => {
        expect(travelAt(0, 0.25, 4, 2)).toBeCloseTo(0.25, 6);
        const period = Math.PI * 4 / 2;
        expect(travelAt(period / 2, 0, 4, 2)).toBeCloseTo(1, 6);
        expect(travelAt(period, 0, 4, 2)).toBeCloseTo(0, 6);
        expect(travelAt(9, 0, 0, 2)).toBe(0);
    });
});

describe("the camera", () => {
    const hero = (x: number, y = 2, vx = 0, onGround = true) => ({ x, y, vx, onGround });
    it("looks ahead and does not go back", () => {
        const view = makeView(2, 2, 8), h = hero(2, 2, 9.5);
        for (let i = 0; i < 600; i++) { h.x += h.vx / 120; followHero(view, h, { halfWidth: 8, levelWidth: 200 }, 1 / 120); }
        expect(view.x).toBeGreaterThan(h.x);
        const far = view.x;
        h.vx = -6;
        for (let i = 0; i < 240; i++) { h.x += h.vx / 120; followHero(view, h, { halfWidth: 8, levelWidth: 200 }, 1 / 120); }
        expect(view.x).toBeGreaterThanOrEqual(far - 1e-9);
    });
    it("climbs only for high places, and at once when the head would leave the picture", () => {
        const view = makeView(2, 2, 8);
        const settle = (y: number) => { for (let i = 0; i < 1200; i++) followHero(view, hero(10, y), { halfWidth: 8, levelWidth: 200, floorY: 4.4 }, 1 / 120); return view.y; };
        expect(settle(4)).toBeCloseTo(4.4, 3);
        expect(settle(7)).toBeCloseTo(7, 3);
        followHero(view, hero(10, 14, 0, false), { halfWidth: 8, levelWidth: 200, topRoom: 3 }, 1 / 120);
        expect(14.9 - view.y).toBeLessThanOrEqual(3 + 1e-9);
    });
    it("stops at the end of the level", () => {
        const view = makeView(2, 2, 8);
        for (let i = 0; i < 1200; i++) followHero(view, hero(49, 2, 9.5), { halfWidth: 8, levelWidth: 50 }, 1 / 120);
        expect(view.x).toBeCloseTo(42, 6);
    });
});
