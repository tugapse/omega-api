// What a throw is, and the measures of the ball that the rules count on. Metres, seconds, radians.

/** The lane runs towards -Z from the foul line at z = 0. */
export const BALL = { radius: 0.109, startZ: -0.25 };

export interface ThrowParams {
    /** Metres per second. */
    speed: number;
    /** Radians from straight down the lane; positive = to the right (+X). */
    angle: number;
    /** Side spin in rad/s around the direction of travel; positive hooks to the left (-X). */
    spin: number;
}

/** The throw in words, for the HUD. */
export function describeThrow(t: ThrowParams): string {
    const hook = Math.abs(t.spin) < 1 ? "no spin" : `spin ${t.spin > 0 ? "←" : "→"} ${Math.round((Math.abs(t.spin) / 25) * 100)}%`;
    const direction = Math.abs(t.angle) < 0.002 ? "straight" : `${t.angle > 0 ? "→" : "←"} ${((Math.abs(t.angle) * 180) / Math.PI).toFixed(1)}°`;
    return `${(t.speed * 3.6).toFixed(0)} km/h · ${direction} · ${hook}`;
}
