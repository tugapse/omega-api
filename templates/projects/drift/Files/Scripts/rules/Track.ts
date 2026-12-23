import { CarState } from "./CarState";
import { TrackPlace } from "./TrackPlace";

/** How a ground holds the tyres: grip (1 on the road) and extra drag (N per m/s). */
export interface Ground {
    grip: number;
    drag: number;
}

/** What a track is made from: the waypoints of its scene and the sizes of its parts. */
export interface TrackSpec {
    /** Control points [x, y] (m), in driving order; the line closes back to the first. */
    points: [number, number][];
    /** The road's width, the kerbs' width, and the open ground from the kerb to the wall (m). */
    width: number;
    kerb?: number;
    runoff?: number;
    /** What is past the kerbs. */
    off: Ground;
}

/** A point of the road's middle line, about a metre from the next. */
export interface Sample {
    x: number;
    y: number;
    /** Unit tangent (the driving direction) and the normal to its left. */
    tx: number;
    ty: number;
    nx: number;
    ny: number;
    /** Distance along the line from the start (m). */
    s: number;
    /** Signed curvature (1/m, positive bends left). */
    bend: number;
}

export type Surface = "road" | "kerb" | "off";

/** A closed road: its middle line, how wide it is, and where its walls stand. */
export class Track {
    /** How the road and the kerbs hold; past them each track has its own ground. */
    static readonly ROAD: Ground = { grip: 1, drag: 0 };
    static readonly KERB: Ground = { grip: 0.95, drag: 30 };
    /** A wall bounce keeps this share of the speed into the wall, and of the speed along it. */
    static readonly WALL_BOUNCE = 0.25;
    static readonly WALL_SCRAPE = 0.92;

    /** Half the road's width, where the kerb ends, and where the wall stands, from the middle (m). */
    readonly half: number;
    readonly kerbEdge: number;
    readonly wall: number;
    readonly off: Ground;
    readonly samples: Sample[];
    readonly length: number;

    constructor(spec: TrackSpec, spacing = 1) {
        const line = TrackLine.through(spec.points, spacing);
        this.samples = line.samples;
        this.length = line.length;
        this.off = spec.off;
        this.half = spec.width / 2;
        this.kerbEdge = this.half + (spec.kerb ?? 1);
        this.wall = this.kerbEdge + (spec.runoff ?? 5);
    }

    /** The sample `ahead` metres along from `index` (behind it when negative). */
    sampleAhead(index: number, ahead: number): Sample {
        const count = this.samples.length, step = this.length / count;
        return this.samples[(((index + Math.round(ahead / step)) % count) + count) % count];
    }

    /**
     * Where (x, y) is on the track. With `hint` (the last index) only the
     * samples near it are searched: a car moves little between two steps.
     */
    placeOf(x: number, y: number, hint = -1): TrackPlace {
        const best = hint < 0 ? this.nearestOfAll(x, y) : this.nearestAround(x, y, hint);
        const at = this.samples[best], dx = x - at.x, dy = y - at.y;
        let along = at.s + dx * at.tx + dy * at.ty;
        if (along < 0) along += this.length;
        if (along >= this.length) along -= this.length;
        return new TrackPlace(best, along, dx * at.nx + dy * at.ny);
    }

    surfaceAt(side: number): Surface {
        const distance = Math.abs(side);
        if (distance <= this.half) return "road";
        return distance <= this.kerbEdge ? "kerb" : "off";
    }

    groundAt(side: number): Ground {
        const surface = this.surfaceAt(side);
        if (surface === "road") return Track.ROAD;
        return surface === "kerb" ? Track.KERB : this.off;
    }

    /**
     * Sets the ground under the car, and pushes it back off the walls.
     * Returns where it is, with the speed it hit a wall at (0 if none).
     */
    keepInside(car: CarState, hint = -1): TrackPlace {
        const place = this.placeOf(car.x, car.y, hint);
        const ground = this.groundAt(place.side);
        car.surfaceGrip = ground.grip;
        car.surfaceDrag = ground.drag;
        const limit = this.wall - car.spec.radius;
        if (Math.abs(place.side) <= limit) return place;
        const hit = this.bounceOffWall(car, place, limit);
        return this.placeOf(car.x, car.y, place.index).withWallHit(hit);
    }

    private bounceOffWall(car: CarState, place: TrackPlace, limit: number): number {
        const at = this.samples[place.index], out = Math.sign(place.side);
        // The wall's outward normal, and the car put back inside it.
        const nx = at.nx * out, ny = at.ny * out, over = Math.abs(place.side) - limit;
        car.x -= nx * over;
        car.y -= ny * over;
        const into = car.vx * nx + car.vy * ny;
        if (into <= 0) return 0;
        const alongX = car.vx - into * nx, alongY = car.vy - into * ny;
        car.vx = alongX * Track.WALL_SCRAPE - into * Track.WALL_BOUNCE * nx;
        car.vy = alongY * Track.WALL_SCRAPE - into * Track.WALL_BOUNCE * ny;
        car.spin *= 0.6;
        return into;
    }

    private nearestOfAll(x: number, y: number): number {
        let best = 0, bestDistance = Infinity;
        this.samples.forEach((at, i) => {
            const distance = (x - at.x) ** 2 + (y - at.y) ** 2;
            if (distance < bestDistance) { bestDistance = distance; best = i; }
        });
        return best;
    }

    private nearestAround(x: number, y: number, hint: number): number {
        const count = this.samples.length;
        let best = hint, bestDistance = Infinity;
        for (let k = -40; k <= 40; k++) {
            const i = (hint + k + count) % count, at = this.samples[i];
            const distance = (x - at.x) ** 2 + (y - at.y) ** 2;
            if (distance < bestDistance) { bestDistance = distance; best = i; }
        }
        return best;
    }
}

/** A smooth closed line through control points, cut into even samples. */
class TrackLine {
    private constructor(readonly samples: Sample[], readonly length: number) { }

    static through(points: [number, number][], spacing: number): TrackLine {
        const dense = TrackLine.curve(points);
        const run = [0];
        for (let i = 1; i <= dense.length; i++) {
            const a = dense[i - 1], b = dense[i % dense.length];
            run.push(run[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
        }
        const length = run[dense.length];
        const count = Math.max(8, Math.round(length / spacing)), step = length / count;
        const even: [number, number][] = [];
        let j = 0;
        for (let i = 0; i < count; i++) {
            const s = i * step;
            while (run[j + 1] < s) j++;
            const a = dense[j], b = dense[(j + 1) % dense.length];
            const f = (s - run[j]) / Math.max(1e-9, run[j + 1] - run[j]);
            even.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
        }
        return new TrackLine(TrackLine.sample(even, step), length);
    }

    /** A dense run of points along a Catmull-Rom curve through the control points. */
    private static curve(points: [number, number][]): [number, number][] {
        const n = points.length, dense: [number, number][] = [];
        for (let i = 0; i < n; i++) {
            const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
            for (let k = 0; k < 40; k++) {
                const t = k / 40;
                dense.push([TrackLine.catmull(p0[0], p1[0], p2[0], p3[0], t), TrackLine.catmull(p0[1], p1[1], p2[1], p3[1], t)]);
            }
        }
        return dense;
    }

    private static catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
        const t2 = t * t, t3 = t2 * t;
        return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
    }

    /** Tangents, normals and bends of evenly spaced points. */
    private static sample(points: [number, number][], step: number): Sample[] {
        const count = points.length;
        const samples: Sample[] = points.map(([x, y], i) => {
            const prev = points[(i - 1 + count) % count], next = points[(i + 1) % count];
            const dx = next[0] - prev[0], dy = next[1] - prev[1], length = Math.hypot(dx, dy) || 1;
            return { x, y, tx: dx / length, ty: dy / length, nx: -dy / length, ny: dx / length, s: i * step, bend: 0 };
        });
        samples.forEach((at, i) => {
            const a = samples[(i - 1 + count) % count], b = samples[(i + 1) % count];
            const turn = Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty);
            at.bend = turn / (2 * step);
        });
        return samples;
    }
}
