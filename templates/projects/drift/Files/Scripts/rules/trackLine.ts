/** How a ground holds the tyres: grip (1 on the road) and extra drag (N per m/s). */
export interface GroundFeel {
    grip: number;
    drag: number;
}

export interface TrackSpec {
    /** What is past the kerbs: its grip (1 on the road) and its drag (N per m/s). */
    off: GroundFeel;
    /** Control points [x, y] (m), in driving order; the line closes back to the first. */
    points: [number, number][];
    /** Road width (m), the kerbs' width, and the grass from the kerb to the wall. */
    width: number;
    kerb?: number;
    runoff?: number;
}

export interface Sample {
    x: number;
    y: number;
    /** Unit tangent (driving direction) and the normal to its left. */
    tx: number;
    ty: number;
    nx: number;
    ny: number;
    /** Distance along the line from the start (m). */
    s: number;
    /** Signed curvature (1/m, positive bends left). */
    bend: number;
}

export interface Track {
    off: GroundFeel;
    samples: Sample[];
    length: number;
    /** Half the road's width, where the kerb ends, and where the wall stands, from the middle (m). */
    half: number;
    kerbEdge: number;
    wall: number;
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function makeTrack(spec: TrackSpec, spacing = 1): Track {
    const pts = spec.points;
    const n = pts.length;
    // A dense run along the curve first, then even steps along it.
    const dense: [number, number][] = [];
    for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
        for (let k = 0; k < 40; k++) {
            const t = k / 40;
            dense.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)]);
        }
    }
    const run = [0];
    for (let i = 1; i <= dense.length; i++) {
        const a = dense[i - 1], b = dense[i % dense.length];
        run.push(run[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const length = run[dense.length];
    const count = Math.max(8, Math.round(length / spacing));
    const step = length / count;
    const at: [number, number][] = [];
    let j = 0;
    for (let i = 0; i < count; i++) {
        const s = i * step;
        while (run[j + 1] < s) j++;
        const a = dense[j], b = dense[(j + 1) % dense.length];
        const f = (s - run[j]) / Math.max(1e-9, run[j + 1] - run[j]);
        at.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
    const samples: Sample[] = at.map(([x, y], i) => {
        const prev = at[(i - 1 + count) % count], next = at[(i + 1) % count];
        const dx = next[0] - prev[0], dy = next[1] - prev[1], l = Math.hypot(dx, dy) || 1;
        return { x, y, tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l, s: i * step, bend: 0 };
    });
    samples.forEach((p, i) => {
        const a = samples[(i - 1 + count) % count], b = samples[(i + 1) % count];
        const turn = Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty);
        p.bend = turn / (2 * step);
    });
    const half = spec.width / 2;
    const kerbEdge = half + (spec.kerb ?? 1);
    return { off: spec.off, samples, length, half, kerbEdge, wall: kerbEdge + (spec.runoff ?? 5) };
}
