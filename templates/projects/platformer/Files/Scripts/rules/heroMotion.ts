// How the hero runs and jumps. The height of a jump follows how long the
// button is held, and two small kindnesses make it feel fair: a jump just after
// leaving a ledge still counts, and so does one just before landing.
import { Body, Contacts, makeBody, moveBody, noContacts, STEP } from "./body";
import { TileGrid } from "./TileGrid";

/** The numbers behind the feel. Speeds in m/s, accelerations in m/s². */
export interface HeroTuning {
    walk: number;
    run: number;
    accel: number;
    airAccel: number;
    decel: number;
    /** Turning round on the ground brakes harder than it speeds up. */
    turn: number;
    jump: number;
    /** Running adds this share of its speed to a jump. */
    jumpFromSpeed: number;
    /** Gravity going up with the button held, going up without it, and falling. */
    gravityHeld: number;
    gravityCut: number;
    gravityFall: number;
    maxFall: number;
    /** Seconds after a ledge in which a jump counts, and before landing in which a press is kept. */
    coyote: number;
    buffer: number;
}

export const HERO_SIZE = { w: 0.7, h: 0.9 };

export const HERO_TUNING: HeroTuning = {
    walk: 6, run: 9.5, accel: 32, airAccel: 22, decel: 38, turn: 60, jump: 18.3, jumpFromSpeed: 0.12,
    gravityHeld: 40, gravityCut: 120, gravityFall: 75, maxFall: 22, coyote: 0.1, buffer: 0.12,
};

/** What the player asks for in one step. */
export interface HeroInput {
    left: boolean;
    right: boolean;
    run: boolean;
    /** The jump button is down. */
    jump: boolean;
    /** It went down since the last step. */
    jumpPressed: boolean;
}

export const NO_INPUT: HeroInput = { left: false, right: false, jump: false, jumpPressed: false, run: false };

export interface HeroMotion {
    body: Body;
    /** 1 to the right, -1 to the left. */
    facing: number;
    airTime: number;
    /** Seconds since a jump press that was not used yet. */
    bufferTime: number;
    /** Going up in a jump, so letting go cuts it short. */
    jumping: boolean;
    /** Left the ground in this step. */
    jumped: boolean;
    contacts: Contacts;
}

export function makeHero(x: number, y: number): HeroMotion {
    return {
        body: makeBody(x, y, HERO_SIZE.w, HERO_SIZE.h, true),
        facing: 1, airTime: 0, bufferTime: Infinity, jumping: false, jumped: false, contacts: noContacts(),
    };
}

function approach(value: number, target: number, rate: number, dt: number): number {
    return value < target ? Math.min(target, value + rate * dt) : Math.max(target, value - rate * dt);
}

export function stepHero(hero: HeroMotion, input: HeroInput, grid: TileGrid, dt = STEP, tuning = HERO_TUNING): void {
    runAcross(hero, input, dt, tuning);
    jump(hero, input, dt, tuning);
    const b = hero.body;
    const rising = hero.jumping && input.jump ? tuning.gravityHeld : tuning.gravityCut;
    b.vy = Math.max(-tuning.maxFall, b.vy - (b.vy > 0 ? rising : tuning.gravityFall) * dt);
    if (b.vy <= 0) hero.jumping = false;
    hero.contacts = moveBody(grid, b, dt);
    if (hero.contacts.bumped) hero.jumping = false;
}

function runAcross(hero: HeroMotion, input: HeroInput, dt: number, tuning: HeroTuning): void {
    const b = hero.body;
    const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (direction === 0) {
        b.vx = approach(b.vx, 0, b.onGround ? tuning.decel : tuning.airAccel * 0.5, dt);
        return;
    }
    hero.facing = direction;
    const top = input.run ? tuning.run : tuning.walk;
    const turning = b.vx * direction < 0;
    let rate = b.onGround ? (turning ? tuning.turn : tuning.accel) : tuning.airAccel;
    // Letting go of run eases back to walking instead of snapping to it.
    if (Math.abs(b.vx) > top && !turning) rate = tuning.decel * 0.5;
    b.vx = approach(b.vx, direction * top, rate, dt);
}

function jump(hero: HeroMotion, input: HeroInput, dt: number, tuning: HeroTuning): void {
    const b = hero.body;
    hero.airTime = b.onGround ? 0 : hero.airTime + dt;
    hero.bufferTime = input.jumpPressed ? 0 : hero.bufferTime + dt;
    hero.jumped = hero.bufferTime <= tuning.buffer && hero.airTime <= tuning.coyote && !hero.jumping;
    if (!hero.jumped) return;
    b.vy = tuning.jump + tuning.jumpFromSpeed * Math.abs(b.vx);
    b.onGround = false;
    hero.jumping = true;
    hero.airTime = tuning.coyote + dt;
    hero.bufferTime = Infinity;
}
