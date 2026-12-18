export class Ease {
    static clamp(value: number, min = 0, max = 1): number {
        return Math.min(max, Math.max(min, value));
    }

    /** 0 to 1 with a soft start and end. */
    static smooth(t: number): number {
        const k = Ease.clamp(t);
        return k * k * (3 - 2 * k);
    }

    static lerp(a: number, b: number, t: number): number {
        return a + (b - a) * t;
    }

    /** The share of the way to go this frame to follow something at `rate` per second, whatever the frame rate. */
    static follow(rate: number, dt: number): number {
        return 1 - Math.exp(-rate * dt);
    }

    /** Moves `value` towards `target` by at most `step`. */
    static towards(value: number, target: number, step: number): number {
        return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
    }
}
