// A slime with a crown: it walks at the hero, crouches, and leaps.
import { moveBody } from "../body";
import { BOSS, BossPattern, pace, setMood, towards } from "./boss";

const WALK = { speed: 2.4, faster: 0.8, time: 2.2 };
const CROUCH = 0.5;
const LEAP = { vy: 15, vx: 6, airTime: 1.1 };

export const kingBlob: BossPattern = {
    size: { w: 2.2, h: 1.9 },
    height: 0,
    firstMood: "walk",
    step(boss, hero, grid, dt) {
        const b = boss.body;
        if (boss.mood === "walk") {
            if (boss.time < dt * 1.5) boss.facing = towards(boss, hero);
            b.vx = boss.facing * (WALK.speed + WALK.faster * (BOSS.hits - boss.hits));
            if (boss.time > WALK.time / pace(boss)) {
                setMood(boss, "crouch");
                b.vx = 0;
            }
        } else if (boss.mood === "crouch" && boss.time > CROUCH / pace(boss)) {
            setMood(boss, "leap");
            b.vy = LEAP.vy;
            b.vx = Math.max(-LEAP.vx, Math.min(LEAP.vx, (hero.x - b.x) / LEAP.airTime));
            b.onGround = false;
        }
        b.vy = Math.max(-25, b.vy - BOSS.gravity * dt);
        const hit = moveBody(grid, b, dt);
        if (hit.wallLeft || hit.wallRight) boss.facing = -boss.facing;
        if (boss.mood !== "leap" || !hit.landed) return [];
        setMood(boss, "walk");
        return ["thud"];
    },
};
