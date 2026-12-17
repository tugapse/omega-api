export type Surface = "tee" | "fairway" | "rough" | "sand" | "green" | "water" | "out";

export interface SurfaceFeel {
    /** Share of the speed into the ground that bounces back. */
    restitution: number;
    /** Share of the speed along the ground kept at a bounce, before spin bites. */
    bounceKeep: number;
    /** How fast a rolling ball slows down, m/s². */
    rolling: number;
}

/** How each surface plays. */
export const FEEL: Record<Surface, SurfaceFeel> = {
    tee: { restitution: 0.35, bounceKeep: 0.75, rolling: 2.2 },
    fairway: { restitution: 0.35, bounceKeep: 0.75, rolling: 2.2 },
    rough: { restitution: 0.22, bounceKeep: 0.5, rolling: 5 },
    sand: { restitution: 0.06, bounceKeep: 0.15, rolling: 12 },
    green: { restitution: 0.2, bounceKeep: 0.5, rolling: 0.55 },
    water: { restitution: 0, bounceKeep: 0, rolling: 50 },
    out: { restitution: 0.25, bounceKeep: 0.5, rolling: 5 },
};

/** A spot on the ground, seen from above. */
export interface Spot {
    x: number;
    z: number;
}

/** What the ball plays on. Heights are y. */
export interface Ground {
    height(x: number, z: number): number;
    /** The unit normal at (x, z), written to `out` and returned. */
    normal(x: number, z: number, out: number[]): number[];
    surface(x: number, z: number): Surface;
}

/** Which way the ground falls at a spot, and how steeply (rise per metre). */
export function downhill(ground: Ground, x: number, z: number): { x: number; z: number; slope: number } {
    const n = ground.normal(x, z, [0, 1, 0]);
    const across = Math.hypot(n[0], n[2]);
    if (across < 1e-9) return { x: 0, z: 0, slope: 0 };
    return { x: n[0] / across, z: n[2] / across, slope: across / Math.max(1e-6, n[1]) };
}

export function distance(a: Spot, b: Spot): number {
    return Math.hypot(a.x - b.x, a.z - b.z);
}

/** The direction from one spot to another: radians from -z, positive to the right. */
export function directionTo(from: Spot, to: Spot): number {
    return Math.atan2(to.x - from.x, from.z - to.z);
}

/** The spot `length` metres away in a direction. */
export function spotAlong(from: Spot, direction: number, length: number): Spot {
    return { x: from.x + Math.sin(direction) * length, z: from.z - Math.cos(direction) * length };
}

/** Distance from a spot to a line through several points. */
export function distanceToLine(line: readonly Spot[], x: number, z: number): number {
    let best = Infinity;
    for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], dx = line[i].x - a.x, dz = line[i].z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return best;
}

/**
 * Where to drop a ball that went into the water at `wet`: back along the line
 * it came on, onto dry ground and a little further.
 */
export function dropSpot(ground: Ground, from: Spot, wet: Spot): Spot {
    const length = distance(from, wet), back = directionTo(wet, from);
    for (let d = 0.5; d < length; d += 0.5) {
        const at = spotAlong(wet, back, d);
        const surface = ground.surface(at.x, at.z);
        if (surface !== "water" && surface !== "out") return spotAlong(wet, back, Math.min(length, d + 2));
    }
    return { ...from };
}
