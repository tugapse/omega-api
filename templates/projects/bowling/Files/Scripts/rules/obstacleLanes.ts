// What stands on the lane at each level of the obstacle mode. Seeded, so a level
// is the same lane for every player. Placing and moving it is the scene's business.
import { BALL } from "./throwing";

export type ObstacleSpec =
    /** A fixed post (traffic bollard). */
    | { kind: 'post'; x: number; z: number }
    /** A short rubber bumper the ball bounces off. */
    | { kind: 'bumper'; x: number; z: number }
    /** A bar sliding across the lane: x = range · sin(2πt / period + phase). */
    | { kind: 'slider'; z: number; range: number; period: number; phase: number }
    /** A paddle turning about its centre, `speed` rad/s. */
    | { kind: 'spinner'; x: number; z: number; speed: number }
    /** A stretch of lane that pushes the ball sideways (`accel` m/s², + is to the right). */
    | { kind: 'wind'; z0: number; z1: number; accel: number };

export type ObstacleKind = ObstacleSpec['kind'];

/** Sizes, in metres. */
export const OBSTACLE = {
    post: { radius: 0.09, height: 0.4 },
    bumper: { radius: 0.07, height: 0.12 },
    slider: { half: [0.17, 0.15, 0.06] as [number, number, number] },
    spinner: { half: [0.25, 0.12, 0.035] as [number, number, number] },
};

function seeded(seed: number): () => number {
    let s = (seed * 2654435761) >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 2 ** 32;
    };
}

/** Half-width of the band a fixed obstacle blocks for the ball's centre. */
function blockedHalfWidth(o: ObstacleSpec): number {
    if (o.kind === 'post') return OBSTACLE.post.radius + BALL.radius;
    if (o.kind === 'bumper') return OBSTACLE.bumper.radius + BALL.radius;
    if (o.kind === 'spinner') return OBSTACLE.spinner.half[2] + BALL.radius; // its centre never leaves
    return 0;
}

/** The fixed obstacles as discs a rolling ball's centre must keep out of (radius includes the ball). */
export function fixedDiscs(layout: readonly ObstacleSpec[]): { x: number; z: number; r: number }[] {
    return layout.flatMap((o) => (o.kind === 'post' || o.kind === 'bumper' || o.kind === 'spinner') ? [{ x: o.x, z: o.z, r: blockedHalfWidth(o) }] : []);
}

/** The whole sweep of each paddle, as discs (radius includes the ball): a line outside them never meets it. */
export function sweepDiscs(layout: readonly ObstacleSpec[]): { x: number; z: number; r: number }[] {
    return layout.flatMap((o) => (o.kind === 'spinner' ? [{ x: o.x, z: o.z, r: OBSTACLE.spinner.half[0] + OBSTACLE.spinner.half[2] + BALL.radius }] : []));
}

/**
 * The middle of the widest corridor a straight roll (x = const) can take past
 * every fixed obstacle, kept away from the gutters (|x| ≤ 0.32), or null when
 * it is narrower than 8 cm.
 */
export function straightPath(layout: ObstacleSpec[]): number | null {
    const fixed = layout.filter((o): o is Extract<ObstacleSpec, { x: number; z: number }> => o.kind === 'post' || o.kind === 'bumper' || o.kind === 'spinner');
    const free = (x: number) => fixed.every((o) => Math.abs(o.x - x) > blockedHalfWidth(o) + 0.01);
    let best: [number, number] | null = null;
    let start: number | null = null;
    const step = 0.01;
    for (let i = -32; i <= 33; i++) {
        const x = i * step;
        if (i <= 32 && free(x)) { if (start === null) start = x; continue; }
        if (start !== null) {
            const end = x - step;
            if (!best || end - start > best[1] - best[0]) best = [start, end];
            start = null;
        }
    }
    return best && best[1] - best[0] >= 0.08 ? (best[0] + best[1]) / 2 : null;
}

export const hasStraightPath = (layout: ObstacleSpec[]) => straightPath(layout) !== null;

/**
 * The phase for a bar at `z` that is where a bar at `z0` (phase `p`) was when
 * a ball at about 7.8 m/s passed it: one gap in time then lets the ball past
 * both. Higher levels add an offset, so the gap is narrower.
 */
function synced(p: number, z0: number, z: number, period: number): number {
    return p - (2 * Math.PI * ((z0 - z) / 7.8)) / period;
}

/**
 * What stands on the lane at `level` (1 is a clean lane). The kinds and how
 * fast they move come from the level; where they stand comes from a seed per
 * level, so the same level is the same lane for every player.
 */
export function levelLayout(level: number): ObstacleSpec[] {
    const rnd = seeded(level * 7919 + 13);
    const between = (a: number, b: number) => a + rnd() * (b - a);
    const side = () => (rnd() < 0.5 ? -1 : 1);
    for (let attempt = 0; attempt < 50; attempt++) {
        const out: ObstacleSpec[] = [];
        const post = (z0: number, z1: number) => out.push({ kind: 'post', x: between(-0.34, 0.34), z: between(z0, z1) });
        const bumpers = (n: number, z0: number, z1: number) => {
            for (let i = 0; i < n; i++) out.push({ kind: 'bumper', x: between(-0.38, 0.38), z: z0 + ((z1 - z0) * (i + rnd() * 0.5)) / n });
        };
        const slider = (z: number, period: number, phase = rnd() * Math.PI * 2) => out.push({ kind: 'slider', z, range: 0.33, period, phase });
        switch (Math.min(level, 8)) {
            case 1: break;
            case 2: post(-5, -7); post(-9.5, -11.5); break;
            case 3: post(-4.5, -6); post(-10.5, -12); slider(-8.2, 3.2); break;
            case 4: bumpers(3, -4.5, -7); post(-12, -13); slider(-9.8, 2.6); break;
            case 5:
                out.push({ kind: 'spinner', x: 0.22 * side(), z: -8, speed: 1.6 * side() });
                post(-4.5, -5.8); post(-10.2, -11);
                out.push({ kind: 'wind', z0: -11.5, z1: -14.5, accel: 0.5 * side() });
                break;
            case 6: {
                const p = rnd() * Math.PI * 2;
                // The second bar lags the first by the ball's time between them, so one gap lets it past both.
                slider(-5.8, 2.6, p); slider(-11.2, 2.6, synced(p, -5.8, -11.2, 2.6));
                out.push({ kind: 'spinner', x: 0.22 * side(), z: -8.5, speed: 2 * side() });
                bumpers(2, -12.8, -14);
                break;
            }
            case 7: {
                const p = rnd() * Math.PI * 2;
                out.push({ kind: 'spinner', x: 0.22 * side(), z: -7.5, speed: 2.6 * side() });
                slider(-5.2, 2, p); slider(-10, 2, synced(p, -5.2, -10, 2) + 0.6);
                out.push({ kind: 'wind', z0: -11.5, z1: -14.5, accel: 0.7 * side() });
                post(-12.5, -13.5); post(-3.6, -4.2);
                break;
            }
            default: {
                const p = rnd() * Math.PI * 2;
                out.push({ kind: 'spinner', x: 0.2 * side(), z: -8, speed: 3 * side() });
                slider(-4.8, 1.8, p); slider(-6.4, 1.8, synced(p, -4.8, -6.4, 1.8) + 0.8); slider(-10.4, 1.8, synced(p, -4.8, -10.4, 1.8) + 0.5);
                out.push({ kind: 'wind', z0: -11.5, z1: -15, accel: 0.9 * side() });
                bumpers(3, -12, -14.5);
                break;
            }
        }
        if (hasStraightPath(out)) return out;
    }
    return [];
}

/**
 * True when a straight roll from `x` at `aim` (radians), at `speed` m/s, finds
 * every moving obstacle out of its way, the obstacle clock reading `t0` as the
 * ball leaves the foul line. Fixed obstacles are fixedDiscs' business.
 */
export function movingClear(layout: readonly ObstacleSpec[], t0: number, x: number, aim: number, speed: number, margin = 0.015): boolean {
    const start = BALL.startZ;
    const clear = BALL.radius + margin;
    return layout.every((o) => {
        if (o.kind !== 'slider' && o.kind !== 'spinner') return true;
        // Every few centimetres of the ball's way through the obstacle's reach.
        for (let dz = -0.4; dz <= 0.4001; dz += 0.04) {
            const z = o.z + dz;
            const t = t0 + (start - z) / speed;
            const bx = x + Math.tan(aim) * (start - z);
            if (o.kind === 'slider') {
                const sx = o.range * Math.sin((2 * Math.PI * t) / o.period + o.phase);
                const [hx, , hz] = OBSTACLE.slider.half;
                const gx = Math.max(0, Math.abs(bx - sx) - hx), gz = Math.max(0, Math.abs(dz) - hz);
                if (Math.hypot(gx, gz) < clear) return false;
            } else {
                // The paddle: a segment through its centre, turned by speed · t about Y (local x → (cos, -sin) in x, z).
                const a = o.speed * t, half = OBSTACLE.spinner.half[0];
                const ux = Math.cos(a), uz = -Math.sin(a);
                const px = bx - o.x, pz = dz;
                const along = Math.max(-half, Math.min(half, px * ux + pz * uz));
                if (Math.hypot(px - along * ux, pz - along * uz) < OBSTACLE.spinner.half[2] + clear) return false;
            }
        }
        return true;
    });
}
