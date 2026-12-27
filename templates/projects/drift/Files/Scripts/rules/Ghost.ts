import type { CarSpot } from "./CarState";

/** A lap driven before, to race against: where the car was, many times a second. */
export class Ghost {
    /** Samples a second. Each keeps x and y in cm and the heading in milliradians. */
    static readonly RATE = 30;

    constructor(
        /** The lap's time (s). */
        readonly time: number,
        /** The samples, flat: x, y, heading, x, y, heading, … */
        readonly data: readonly number[],
    ) { }

    /** A ghost as it was saved, or null. */
    static from(saved: { time: number; data: number[] } | null): Ghost | null {
        return saved ? new Ghost(saved.time, saved.data) : null;
    }

    /** Where it is `t` s into its lap, between two samples (null after it ends). */
    at(t: number): CarSpot | null {
        const count = this.data.length / 3;
        if (count < 2 || t < 0) return null;
        const f = t * Ghost.RATE, i = Math.floor(f);
        if (i >= count - 1) return null;
        const k = f - i, a = i * 3, b = a + 3, d = this.data;
        let turn = (d[b + 2] - d[a + 2]) / 1000;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        return {
            x: (d[a] + (d[b] - d[a]) * k) / 100,
            y: (d[a + 1] + (d[b + 1] - d[a + 1]) * k) / 100,
            heading: d[a + 2] / 1000 + turn * k,
        };
    }
}

/** Records a lap as it is driven. */
export class GhostRecorder {
    private _data: number[] = [];
    private _next = 0;

    /** Starts a new lap at race time `t`. */
    begin(t: number): void {
        this._data = [];
        this._next = t;
    }

    /** Adds where the car is, if a sample is due at race time `t`. */
    add(t: number, spot: CarSpot): void {
        while (t >= this._next) {
            this._data.push(Math.round(spot.x * 100), Math.round(spot.y * 100), Math.round(spot.heading * 1000));
            this._next += 1 / Ghost.RATE;
        }
    }

    /** The lap so far, as a ghost of `time` s. */
    finish(time: number): Ghost {
        return new Ghost(time, this._data.slice());
    }
}
