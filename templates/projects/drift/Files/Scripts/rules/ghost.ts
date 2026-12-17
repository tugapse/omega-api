/** Samples per second, and how each is kept: x, y in cm and the heading in milliradians. */
export const GHOST_RATE = 30;

export interface Ghost {
    /** The lap time (s), and the samples, flat: x, y, heading, x, y, heading, ... */
    time: number;
    data: number[];
}

/** Records a lap as it is driven. */
export class Recorder {
    private data: number[] = [];
    private next = 0;

    /** Starts a new lap at race time `t`. */
    begin(t: number): void {
        this.data = [];
        this.next = t;
    }

    /** Adds the car's place if a sample is due at race time `t`. */
    add(t: number, x: number, y: number, heading: number): void {
        while (t >= this.next) {
            this.data.push(Math.round(x * 100), Math.round(y * 100), Math.round(heading * 1000));
            this.next += 1 / GHOST_RATE;
        }
    }
    /** The lap so far as a ghost of `time` s. */
    finish(time: number): Ghost { return { time, data: this.data.slice() }; }
}

/** Where the ghost is `t` s into its lap (null after it ends). */
export function ghostAt(g: Ghost, t: number): { x: number; y: number; heading: number } | null {
    const n = g.data.length / 3;
    if (n < 2 || t < 0) return null;
    const f = t * GHOST_RATE;
    const i = Math.floor(f);
    if (i >= n - 1) return null;
    const k = f - i, a = i * 3, b = a + 3, d = g.data;
    let dh = (d[b + 2] - d[a + 2]) / 1000;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    return {
        x: (d[a] + (d[b] - d[a]) * k) / 100,
        y: (d[a + 1] + (d[b + 1] - d[a + 1]) * k) / 100,
        heading: d[a + 2] / 1000 + dh * k,
    };
}
