// What every boss shares: three stomps beat it, it flashes after each one, and
// it gets quicker. How each one moves is in its own file.
import { Body, makeBody, overlap } from "../body";
import { TileGrid } from "../TileGrid";

export const BOSS = {
    hits: 3,
    /** It flashes this long after a stomp: no harm either way. */
    hurtTime: 1.3,
    gravity: 40,
    bounce: 13,
    bounceHeld: 17,
    shotLife: 6,
};

export interface Shot { body: Body; gravity: number; time: number; gone: boolean }

export type BossMood = "idle" | "walk" | "crouch" | "leap" | "aim" | "shoot" | "fly" | "swoop" | "rest" | "rise" | "down" | "gone";

/** What a boss does that is heard: it lands, fires, or drops something. */
export type BossDeed = "thud" | "bossShot" | "drop";

export interface BossState {
    body: Body;
    hits: number;
    mood: BossMood;
    /** Seconds in this mood, and since the fight began. */
    time: number;
    clock: number;
    facing: number;
    /** Seconds left flashing. */
    hurt: number;
    /** The height of the floor it stands on. */
    floor: number;
    shots: Shot[];
    /** Shots fired since the mood changed. */
    fired: number;
}

/** What moves a boss. */
export interface BossPattern {
    size: { w: number; h: number };
    /** How high over the floor it starts. */
    height: number;
    firstMood: BossMood;
    step(boss: BossState, hero: Body, grid: TileGrid, dt: number): BossDeed[];
    /** After a stomp that does not beat it. */
    stomped?(boss: BossState): void;
}

export function makeBoss(pattern: BossPattern, x: number, floor: number): BossState {
    return {
        body: makeBody(x, floor + pattern.height, pattern.size.w, pattern.size.h, pattern.height === 0),
        hits: BOSS.hits, mood: "idle", time: 0, clock: 0, facing: -1, hurt: 0, floor, shots: [], fired: 0,
    };
}

export function setMood(boss: BossState, mood: BossMood): void {
    boss.mood = mood;
    boss.time = 0;
    boss.fired = 0;
}

/** How much quicker it is for the stomps taken. */
export function pace(boss: BossState): number {
    return 1 + 0.25 * (BOSS.hits - boss.hits);
}

export function towards(boss: BossState, hero: Body): number {
    return hero.x < boss.body.x ? -1 : 1;
}

export function fire(boss: BossState, x: number, y: number, vx: number, w: number, h: number, gravity = 0): void {
    boss.fired++;
    boss.shots.push({ body: { ...makeBody(x, y, w, h), vx }, gravity, time: 0, gone: false });
}

export function touchesSolid(grid: TileGrid, b: Body): boolean {
    for (let x = Math.floor(b.x - b.w / 2); x <= Math.floor(b.x + b.w / 2 - 1e-6); x++) {
        // The wall left of the level is not one of its tiles: a shot flies on past it.
        for (let y = Math.floor(b.y); y <= Math.floor(b.y + b.h - 1e-6); y++) if (x >= 0 && grid.solid(x, y)) return true;
    }
    return false;
}

export function wakeBoss(boss: BossState, pattern: BossPattern): void {
    if (boss.mood !== "idle") return;
    setMood(boss, pattern.firstMood);
    boss.clock = 0;
}

export function stepBoss(boss: BossState, pattern: BossPattern, hero: Body, grid: TileGrid, dt: number): BossDeed[] {
    boss.time += dt;
    boss.hurt = Math.max(0, boss.hurt - dt);
    stepShots(boss, grid, dt);
    if (boss.mood === "idle" || boss.mood === "gone") return [];
    if (boss.mood === "down") {
        // Beaten: it flips and falls through the floor.
        boss.body.vy -= BOSS.gravity * dt;
        boss.body.y += boss.body.vy * dt;
        if (boss.time > 2.5) setMood(boss, "gone");
        return [];
    }
    boss.clock += dt;
    return pattern.step(boss, hero, grid, dt);
}

function stepShots(boss: BossState, grid: TileGrid, dt: number): void {
    for (const shot of boss.shots) {
        shot.time += dt;
        shot.body.vy -= shot.gravity * dt;
        shot.body.x += shot.body.vx * dt;
        shot.body.y += shot.body.vy * dt;
        if (shot.time > BOSS.shotLife || shot.body.y < -2 || touchesSolid(grid, shot.body)) shot.gone = true;
    }
    boss.shots = boss.shots.filter((shot) => !shot.gone);
}

/** stomp: it lost a hit; down: its last one; bounce: stomped while it flashes; hurt: it or a shot hurt the hero. */
export type BossContact = "stomp" | "down" | "bounce" | "hurt" | null;

/** The hero against the boss and its shots. `before` is where the hero's feet were before this step. */
export function bossContact(boss: BossState, pattern: BossPattern, hero: Body, before: number, star = false): BossContact {
    if (boss.mood === "down" || boss.mood === "gone") return null;
    const shot = boss.shots.find((s) => overlap(hero, s.body));
    if (shot) {
        boss.shots = boss.shots.filter((s) => s !== shot);
        return star ? null : "hurt";
    }
    if (!overlap(hero, boss.body)) return null;
    const top = boss.body.y + boss.body.h;
    const fromAbove = hero.vy <= 0 && before >= top - Math.min(0.6, boss.body.h * 0.4);
    if ((fromAbove || star) && boss.hurt <= 0) return takeHit(boss, pattern);
    if (fromAbove) return "bounce";
    return boss.hurt > 0 || star ? null : "hurt";
}

function takeHit(boss: BossState, pattern: BossPattern): BossContact {
    boss.hits--;
    boss.hurt = BOSS.hurtTime;
    if (boss.hits > 0) {
        pattern.stomped?.(boss);
        return "stomp";
    }
    setMood(boss, "down");
    boss.body.vy = 8;
    boss.shots = [];
    return "down";
}
