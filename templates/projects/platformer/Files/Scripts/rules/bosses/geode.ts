// A crystal golem: it walks, aims, and fires shards. Low ones are jumped over;
// under high ones the hero stays down.
import { moveBody } from "../body";
import { BOSS, BossPattern, BossState, fire, pace, setMood, towards } from "./boss";

const WALK = { speed: 1.6, time: 2 };
const AIM = 0.6;
const SHARD = { w: 0.55, h: 0.35, speed: 7.5, every: 0.5, low: 0.15, high: 1.2 };

/** Fires the next shard when it is due; one more for each stomp taken. */
function volley(boss: BossState): boolean {
    const count = 1 + BOSS.hits - boss.hits;
    if (boss.fired >= count) {
        if (boss.time > count * SHARD.every + 0.3) setMood(boss, "walk");
        return false;
    }
    if (boss.time < boss.fired * SHARD.every) return false;
    const b = boss.body, height = boss.fired % 2 === 1 ? SHARD.high : SHARD.low;
    fire(boss, b.x + boss.facing * (b.w / 2 + 0.3), boss.floor + height, boss.facing * SHARD.speed, SHARD.w, SHARD.h);
    return true;
}

export const geode: BossPattern = {
    size: { w: 2, h: 2.3 },
    height: 0,
    firstMood: "walk",
    step(boss, hero, grid, dt) {
        const b = boss.body;
        let fired = false;
        b.vx = 0;
        if (boss.mood === "walk") {
            if (boss.time < dt * 1.5) boss.facing = towards(boss, hero);
            b.vx = boss.facing * WALK.speed * pace(boss);
            if (boss.time > WALK.time) setMood(boss, "aim");
        } else if (boss.mood === "aim") {
            boss.facing = towards(boss, hero);
            if (boss.time > AIM / pace(boss)) setMood(boss, "shoot");
        } else {
            fired = volley(boss);
        }
        b.vy = Math.max(-25, b.vy - BOSS.gravity * dt);
        const hit = moveBody(grid, b, dt);
        if (hit.wallLeft || hit.wallRight) boss.facing = -boss.facing;
        return fired ? ["bossShot"] : [];
    },
};
