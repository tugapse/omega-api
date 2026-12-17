// A drone: it flies out of reach dropping bolts, then swoops down and rests on
// the floor, where it can be stomped.
import { BossPattern, fire, pace, setMood, towards, touchesSolid } from "./boss";

const HOVER = 5.6;
const FLY = 3;
const DROP_EVERY = 2.4;
const SWOOP_EVERY = 5.5;
const DIVE = 8;
const REST = 1.5;
const RISE = 4;
const BOLT = { size: 0.4, gravity: 24 };

/** Whether something that happens every `every` seconds happens in this step. */
const due = (clock: number, every: number, dt: number) => Math.floor(clock / every) > Math.floor((clock - dt) / every);

export const turbine: BossPattern = {
    size: { w: 2.2, h: 1.1 },
    height: HOVER,
    firstMood: "fly",
    stomped(boss) {
        if (boss.mood === "rest" || boss.mood === "swoop") setMood(boss, "rise");
    },
    step(boss, hero, grid, dt) {
        const b = boss.body, top = boss.floor + HOVER;
        let dropped = false, landed = false;
        b.vy = 0;
        if (boss.mood === "fly") {
            b.vx = boss.facing * FLY * pace(boss);
            b.y = top + Math.sin(boss.clock * 3) * 0.25;
            dropped = due(boss.clock, DROP_EVERY / pace(boss), dt);
            if (dropped) fire(boss, b.x, b.y - 0.1, 0, BOLT.size, BOLT.size, BOLT.gravity);
            if (due(boss.clock, SWOOP_EVERY, dt)) {
                setMood(boss, "swoop");
                boss.facing = towards(boss, hero);
            }
        } else if (boss.mood === "swoop") {
            b.vy = -DIVE;
            b.vx = Math.max(-DIVE, Math.min(DIVE, (hero.x - b.x) * 2.5));
            landed = b.y <= boss.floor + 0.05;
            if (landed) {
                b.vx = b.vy = 0;
                setMood(boss, "rest");
            }
        } else if (boss.mood === "rest") {
            b.vx = 0;
            if (boss.time > REST / pace(boss)) setMood(boss, "rise");
        } else {
            b.vx = 0;
            b.vy = RISE;
            if (b.y >= top) setMood(boss, "fly");
        }
        // It turns at the walls; up and down nothing stops it but the floor.
        const x = b.x + b.vx * dt;
        if (touchesSolid(grid, { ...b, x })) boss.facing = -boss.facing;
        else b.x = x;
        if (boss.mood !== "fly") b.y = Math.max(boss.floor, b.y + b.vy * dt);
        return landed ? ["thud"] : dropped ? ["drop"] : [];
    },
};
