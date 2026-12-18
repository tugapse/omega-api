import { describe, it } from "node:test";
import { expect } from "./expect";
import { gridOf } from "./textLevel";
import { makeBody, STEP } from "../Files/Scripts/rules/body";
import { bossContact, BossPattern, BossState, makeBoss, setMood, stepBoss, wakeBoss } from "../Files/Scripts/rules/bosses/boss";
import { geode } from "../Files/Scripts/rules/bosses/geode";
import { kingBlob } from "../Files/Scripts/rules/bosses/kingBlob";
import { turbine } from "../Files/Scripts/rules/bosses/turbine";

const room = gridOf([...Array(8).fill("#" + ".".repeat(30) + "#"), "#".repeat(32), "#".repeat(32)]);
const hero = (x: number, y = 2, vy = 0) => ({ ...makeBody(x, y, 0.7, 0.9, true), vy });
const run = (boss: BossState, pattern: BossPattern, seconds: number, each?: () => void) => {
    const deeds: string[] = [];
    for (let t = 0; t < seconds; t += STEP) { deeds.push(...stepBoss(boss, pattern, hero(8), room, STEP)); each?.(); }
    return deeds;
};

describe("bosses", () => {
    it("wait until they are woken", () => {
        const boss = makeBoss(kingBlob, 20, 2);
        run(boss, kingBlob, 2);
        expect(boss.body.x).toBe(20);
        expect(boss.mood).toBe("idle");
    });
    it("King Blob walks, crouches, leaps at the hero and lands", () => {
        const boss = makeBoss(kingBlob, 20, 2), moods = new Set<string>();
        wakeBoss(boss, kingBlob);
        const deeds = run(boss, kingBlob, 4, () => moods.add(boss.mood));
        expect(boss.body.x).toBeLessThan(20);
        expect(["walk", "crouch", "leap"].every((mood) => moods.has(mood))).toBe(true);
        expect(deeds.includes("thud")).toBe(true);
    });
    it("Geode fires one low shard, and more, high ones too, after stomps", () => {
        const boss = makeBoss(geode, 20, 2);
        wakeBoss(boss, geode);
        expect(run(boss, geode, 4).length).toBe(1);
        boss.hits = 1;
        setMood(boss, "aim");
        const heights: number[] = [];
        let fired = 0;
        run(boss, geode, 2.6, () => {
            if (boss.fired > fired) heights.push(boss.shots[boss.shots.length - 1].body.y);
            fired = boss.fired;
        });
        expect(heights.length).toBe(3);
        expect(heights[0]).toBeLessThan(2.9);
        expect(heights[1]).toBeGreaterThan(2.9);
    });
    it("Turbine stays out of reach dropping bolts, then comes down to rest", () => {
        const boss = makeBoss(turbine, 16, 2);
        wakeBoss(boss, turbine);
        let low = Infinity, rested = false;
        const deeds = run(boss, turbine, 4, () => { low = Math.min(low, boss.body.y); });
        expect(low).toBeGreaterThan(6.3);
        expect(deeds.includes("drop")).toBe(true);
        run(boss, turbine, 4, () => { rested ||= boss.mood === "rest"; });
        expect(rested).toBe(true);
    });
    it("a stomp costs a hit and starts a flash; its side hurts; the third stomp beats it", () => {
        const boss = makeBoss(kingBlob, 20, 2), top = 3.9, falling = hero(20, top - 0.1, -5);
        const touch = (h: ReturnType<typeof hero>, before: number) => bossContact(boss, kingBlob, h, before);
        expect(touch(falling, top + 0.05)).toBe("stomp");
        expect(touch(falling, top + 0.05)).toBe("bounce");
        expect(touch(hero(19), 2)).toBe(null);
        boss.hurt = 0;
        expect(touch(hero(19), 2)).toBe("hurt");
        expect(touch(falling, top + 0.05)).toBe("stomp");
        boss.hurt = 0;
        expect(touch(falling, top + 0.05)).toBe("down");
        expect(boss.mood).toBe("down");
    });
});
