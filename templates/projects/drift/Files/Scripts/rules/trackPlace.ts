import { Car } from "./car";
import { endDrift } from "./driftAssist";
import { GroundFeel, Sample, Track } from "./trackLine";

export interface Place {
    /** The nearest sample, and the distance along the line (m) and across it (m, positive to the left). */
    index: number;
    along: number;
    side: number;
}

export type Surface = "road" | "kerb" | "off";

/** How the road and the kerbs hold; past them each track has its own ground. */
export const SURFACE: Record<Exclude<Surface, "off">, GroundFeel> = {
    road: { grip: 1, drag: 0 },
    kerb: { grip: 0.95, drag: 30 },
};

function surfaceFeel(track: Track, s: Surface): GroundFeel {
    return s === "off" ? track.off : SURFACE[s];
}

/** A wall bounce keeps this share of the speed into the wall, and of the speed along it. */
export const WALL = { bounce: 0.25, scrape: 0.92 };

/**
 * Where (x, y) is on the track. With `hint` (the last index) only the samples
 * near it are searched; the track must not come back within this window.
 */
export function placeOn(track: Track, x: number, y: number, hint = -1): Place {
    const ss = track.samples, n = ss.length;
    let best = 0, bestD = Infinity;
    const look = (i: number) => {
        const p = ss[i];
        const d = (x - p.x) ** 2 + (y - p.y) ** 2;
        if (d < bestD) { bestD = d; best = i; }
    };
    if (hint < 0) for (let i = 0; i < n; i++) look(i);
    else for (let k = -40; k <= 40; k++) look((hint + k + n) % n);
    // Between the nearest sample and its better neighbour.
    const p = ss[best];
    const dx = x - p.x, dy = y - p.y;
    const ahead = dx * p.tx + dy * p.ty;
    let along = p.s + ahead;
    if (along < 0) along += track.length;
    if (along >= track.length) along -= track.length;
    return { index: best, along, side: dx * p.nx + dy * p.ny };
}

export function surfaceAt(track: Track, side: number): Surface {
    const d = Math.abs(side);
    return d <= track.half ? "road" : d <= track.kerbEdge ? "kerb" : "off";
}

/** The sample `ahead` metres along from `index`. */
export function sampleAhead(track: Track, index: number, ahead: number): Sample {
    const n = track.samples.length;
    const step = track.length / n;
    return track.samples[(((index + Math.round(ahead / step)) % n) + n) % n];
}

/**
 * Sets the ground under the car from where it is, and pushes it back off the
 * walls. Returns its place and the speed it hit a wall with (0 if none).
 */
export function keepOnTrack(track: Track, car: Car, hint = -1): Place & { hit: number } {
    let place = placeOn(track, car.x, car.y, hint);
    const surface = surfaceFeel(track, surfaceAt(track, place.side));
    car.surfaceGrip = surface.grip;
    car.surfaceDrag = surface.drag;
    let hit = 0;
    const limit = track.wall - car.spec.radius;
    if (Math.abs(place.side) > limit) {
        const p = track.samples[place.index];
        const out = Math.sign(place.side);
        // The wall's outward normal, and the car put back inside it.
        const nx = p.nx * out, ny = p.ny * out;
        const over = Math.abs(place.side) - limit;
        car.x -= nx * over;
        car.y -= ny * over;
        const into = car.vx * nx + car.vy * ny;
        if (into > 0) {
            hit = into;
            // Bounce off the wall and scrape along it.
            const tx = car.vx - into * nx, ty = car.vy - into * ny;
            car.vx = tx * WALL.scrape - into * WALL.bounce * nx;
            car.vy = ty * WALL.scrape - into * WALL.bounce * ny;
            car.spin *= 0.6;
            if (into > 3) endDrift(car);
        }
        place = placeOn(track, car.x, car.y, place.index);
    }
    return { ...place, hit };
}
