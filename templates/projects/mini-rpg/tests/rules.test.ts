import { describe, it } from "node:test";
import { expect } from "./expect";
import { CameraBounds } from "../Files/Scripts/rules/CameraBounds";
import { Dialogue } from "../Files/Scripts/rules/Dialogue";
import { Facing, Facings } from "../Files/Scripts/rules/Facing";
import { Health } from "../Files/Scripts/rules/Health";
import { Inventory } from "../Files/Scripts/rules/Inventory";
import { Quest } from "../Files/Scripts/rules/Quest";
import { SLIME, SlimeBrain } from "../Files/Scripts/rules/SlimeBrain";
import { WalkGrid } from "../Files/Scripts/rules/WalkGrid";

/** A room of text, "#" solid, the top row first. */
const room = (rows: string[]) => new WalkGrid((x, y) => {
    const row = rows[rows.length - 1 - y];
    return !row || x < 0 || x >= row.length || row[x] === "#";
});

describe("WalkGrid", () => {
    const grid = room(["#####", "#...#", "#...#", "#...#", "#####"]);
    const box = { x: 2.5, y: 2.5, halfWidth: 0.3, halfHeight: 0.2 };

    it("walks across open floor", () => {
        expect(grid.move(box, 0.4, 0)).toEqual({ x: 2.9, y: 2.5 });
    });

    it("stops against a wall, right next to it", () => {
        const to = grid.move(box, 5, 0);
        expect(to.x).toBeCloseTo(4 - 0.3, 2);
        expect(grid.blocked({ ...box, x: to.x })).toBe(false);
        const back = grid.move(box, -5, 0);
        expect(back.x).toBeCloseTo(1 + 0.3, 2);
    });

    it("slides along a wall when walking into it at a slant", () => {
        const to = grid.move({ ...box, y: 3.7 }, 0.5, 0.5);
        expect(to.x).toBeCloseTo(3, 2);
        expect(to.y).toBeCloseTo(4 - 0.2, 2);
    });

    it("does not tunnel through a thin wall in one long step", () => {
        const thin = room(["#######", "#..#..#", "#######"]);
        expect(thin.move({ x: 1.5, y: 1.5, halfWidth: 0.3, halfHeight: 0.2 }, 4, 0).x).toBeLessThan(3);
    });
});

describe("Facings", () => {
    it("looks where it walks, and keeps looking when it stops", () => {
        expect(Facings.of(0, 1, Facing.Down)).toBe(Facing.Up);
        expect(Facings.of(-1, 0, Facing.Up)).toBe(Facing.Left);
        expect(Facings.of(0, 0, Facing.Right)).toBe(Facing.Right);
    });

    it("keeps its facing on a diagonal that includes it", () => {
        expect(Facings.of(1, 1, Facing.Right)).toBe(Facing.Right);
        expect(Facings.of(1, 1, Facing.Down)).toBe(Facing.Up);
    });

    it("picks a frame from the row of the facing", () => {
        expect(Facings.frame(Facing.Left, false, 3)).toBe(6);
        const frames = new Set([0, 0.5, 1, 1.4].map((walked) => Facings.frame(Facing.Up, true, walked)));
        expect([...frames].every((f) => f >= 3 && f <= 5)).toBe(true);
        expect(frames.size).toBeGreaterThan(1);
    });

    it("turns towards a point", () => {
        expect(Facings.towards(0, 0, 3, 1)).toBe(Facing.Right);
        expect(Facings.towards(0, 0, 0.5, -2)).toBe(Facing.Down);
    });
});

describe("Health", () => {
    it("loses a heart, then cannot be hurt until the safe time passes", () => {
        const h = new Health(3, 1);
        expect(h.hurt()).toBe(true);
        expect(h.hurt()).toBe(false);
        expect(h.hearts).toBe(2);
        h.step(1.01);
        expect(h.hurt()).toBe(true);
        expect(h.hearts).toBe(1);
    });

    it("heals up to the most it can hold, and is down at zero", () => {
        const h = new Health(3, 0);
        h.heal(5);
        expect(h.hearts).toBe(3);
        h.hurt(3);
        expect(h.dead).toBe(true);
        h.restore();
        expect(h.hearts).toBe(3);
    });
});

describe("Inventory", () => {
    it("counts what it gets and only gives what it has", () => {
        const bag = new Inventory();
        bag.add("mushroom", 2);
        bag.add("coin", 5);
        expect(bag.take("mushroom", 3)).toBe(false);
        expect(bag.take("mushroom", 2)).toBe(true);
        expect(bag).toMatchObject({ mushrooms: 0, coins: 5, keys: 0 });
    });
});

describe("Quest", () => {
    it("goes from the errand to the key to the chest", () => {
        const quest = new Quest(3), bag = new Inventory();
        expect(quest.goal(bag)).toBe("");
        expect(quest.talkToElder(bag).lines.length).toBeGreaterThan(1);
        expect(quest.stage).toBe("gathering");
        bag.add("mushroom", 2);
        expect(quest.goal(bag)).toContain("2 / 3");
        expect(quest.talkToElder(bag).gaveKey).toBeUndefined();
        bag.add("mushroom");
        expect(quest.goal(bag)).toContain("Elder");
        expect(quest.talkToElder(bag).gaveKey).toBe(true);
        expect(bag).toMatchObject({ mushrooms: 0, keys: 1 });
        expect(quest.stage).toBe("rewarded");
        quest.finish();
        expect(quest.goal(bag)).toBe("Quest complete!");
    });

    it("keeps the extra mushrooms", () => {
        const quest = new Quest(3), bag = new Inventory();
        quest.talkToElder(bag);
        bag.add("mushroom", 5);
        quest.talkToElder(bag);
        expect(bag.mushrooms).toBe(2);
    });
});

describe("Dialogue", () => {
    it("shows one line at a time and closes after the last", () => {
        const d = new Dialogue();
        d.say("Elder", ["Hello.", "Bye."]);
        expect(d.current).toEqual({ speaker: "Elder", text: "Hello." });
        expect(d.more).toBe(1);
        expect(d.next()).toBe(true);
        expect(d.next()).toBe(false);
        expect(d.current).toBeNull();
    });
});

describe("SlimeBrain", () => {
    const far = { toHeroX: 20, toHeroY: 0, toHomeX: 0, toHomeY: 0 };

    it("chases the hero who comes within sight, and gives up past its reach", () => {
        const brain = new SlimeBrain(SLIME, () => 0.5);
        expect(brain.think(far, 0.1).chasing).toBe(false);
        const chase = brain.think({ ...far, toHeroX: -3, toHeroY: 0 }, 0.1);
        expect(chase).toMatchObject({ chasing: true, x: -1, y: 0, speed: SLIME.chaseSpeed });
        expect(brain.think({ ...far, toHeroX: 6 }, 0.1).chasing).toBe(true);
        expect(brain.think({ ...far, toHeroX: 8 }, 0.1).chasing).toBe(false);
    });

    it("heads home when it has wandered too far", () => {
        const brain = new SlimeBrain(SLIME, () => 0.9);
        const intent = brain.think({ ...far, toHomeX: 0, toHomeY: -5 }, 0.1);
        expect(intent.x).toBeCloseTo(0, 3);
        expect(intent.y).toBeCloseTo(-1, 3);
    });
});

describe("CameraBounds", () => {
    it("keeps the view inside the map", () => {
        expect(CameraBounds.clamp(1, 1, 8, 5, [0, 0], [48, 32])).toEqual([8, 5]);
        expect(CameraBounds.clamp(47, 31, 8, 5, [0, 0], [48, 32])).toEqual([40, 27]);
        expect(CameraBounds.clamp(20, 15, 8, 5, [0, 0], [48, 32])).toEqual([20, 15]);
    });

    it("centres a map smaller than the view", () => {
        expect(CameraBounds.clamp(1, 1, 30, 5, [0, 0], [48, 32])[0]).toBe(24);
    });
});
