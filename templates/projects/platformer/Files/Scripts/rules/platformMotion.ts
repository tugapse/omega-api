// Platforms the hero jumps up through and stands on: some travel, some fall a
// moment after they are stood on. Standing on one carries the hero along.
import { boxBlocked, STEP } from "./body";
import { HERO_TUNING, HeroInput, HeroMotion, stepHero } from "./heroMotion";
import { TileGrid } from "./TileGrid";

/** Drawn thickness, under the top. */
export const PLATFORM_THICKNESS = 0.45;

export interface PlatformState {
    /** The left end, and the height of the top. */
    x: number;
    top: number;
    width: number;
    /** How far it moved in the last step. */
    dx: number;
    dy: number;
    /** It can be stood on. */
    solid: boolean;
}

/** Where along its travel a platform is, from 0 to 1 and back, easing at the ends. */
export function travelAt(elapsed: number, start: number, length: number, speed: number): number {
    if (length === 0 || speed <= 0) return start;
    const period = Math.PI * Math.abs(length) / speed;
    return (1 - Math.cos(Math.acos(1 - 2 * start) + 2 * Math.PI * elapsed / period)) / 2;
}

export function movePlatform(p: PlatformState, x: number, top: number): void {
    p.dx = x - p.x;
    p.dy = top - p.top;
    p.x = x;
    p.top = top;
}

function isOver(p: PlatformState, x: number, width: number): boolean {
    return x + width / 2 > p.x + 0.04 && x - width / 2 < p.x + p.width - 0.04;
}

/**
 * One step of the hero among platforms that have already moved: the one
 * stood on (`riding`) carries the hero, the hero moves, and lands on any top
 * it came down onto. Returns the platform now stood on.
 */
export function stepHeroOnPlatforms(
    hero: HeroMotion, riding: PlatformState | null, platforms: readonly PlatformState[], input: HeroInput, grid: TileGrid,
    dt = STEP, tuning = HERO_TUNING,
): PlatformState | null {
    const b = hero.body;
    if (riding?.solid) {
        if (!boxBlocked(grid, b.x + riding.dx, b.y, b.w, b.h)) b.x += riding.dx;
        if (!boxBlocked(grid, b.x, riding.top, b.w, b.h)) b.y = riding.top;
    }
    const before = b.y;
    stepHero(hero, input, grid, dt, tuning);
    if (b.vy > 0) return null;

    let best: PlatformState | null = null;
    for (const p of platforms) {
        if (!p.solid || !isOver(p, b.x, b.w)) continue;
        const cameDown = before >= Math.min(p.top - p.dy, p.top) - 0.02 && b.y <= p.top + 1e-6;
        if (cameDown && p.top > (best?.top ?? -Infinity)) best = p;
    }
    if (!best || (b.onGround && b.y > best.top)) return null;
    b.y = best.top;
    b.vy = 0;
    b.onGround = true;
    hero.jumping = false;
    return best;
}
