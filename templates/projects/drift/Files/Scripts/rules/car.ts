import { CAR, CarSpec } from "./carSpec";

// The car lives on a flat plane with x and y, seen from above: in the scene, y is -z.
// Its heading is the angle from +x, positive to the left.

/** Seconds of each step of the cars. */
export const STEP = 1 / 120;

/** The turbo: drive and top speed times this. */
export const BOOST = 1.3;

export interface CarInput {
    /** 0 to 1 each. */
    throttle: number;
    brake: number;
    /** -1 (left) to 1 (right). */
    steer: number;
    handbrake: boolean;
    /**
     * With the assist: the curvature (1/m, positive left) that takes the car
     * back to the road's line ahead. A held drift with the wheel let go follows
     * it, so holding the handbrake in a bend carries the car round on its own.
     */
    guide?: number;
}

export const NO_INPUT: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };

/**
 * A slide the assist holds: which way the bend goes (+1 left, -1 right), how
 * long it has lasted (s), and how long the player has steered out of it (s).
 */
export interface AssistedDrift {
    turn: number;
    time: number;
    out: number;
}

export interface Car {
    spec: CarSpec;
    x: number;
    y: number;
    heading: number;
    /** Velocity on the plane (m/s) and the spin (rad/s, positive turns left). */
    vx: number;
    vy: number;
    spin: number;
    /** The front wheels' angle (rad, positive left). */
    wheel: number;
    /** Grip of the ground under the car (1 on the road) and its extra drag (N per m/s). */
    surfaceGrip: number;
    surfaceDrag: number;
    /** Rear tyres' slip (rad, signed), for the drift and the look. */
    slip: number;
    /** Going backwards on purpose (brake held at a standstill). */
    reversing: boolean;
    /** Share (0 to 1) of the rear tyres' grip in use, past 1 they slide. */
    rearLoad: number;
    /** The drift assist: on (a setting), and the slide it is holding (null when none). */
    assist: boolean;
    drift: AssistedDrift | null;
    /** Seconds left before a free slide can start another assisted drift (after one ends). */
    cool: number;
    /**
     * How long (s) the wheel has been at full lock, for the assist; -1 until it
     * is let go after a drift (steering out at full lock never starts the next).
     */
    lock: number;
    /** Turbo time left (s): more drive and a higher top speed while it lasts. */
    boost: number;
}

export function makeCar(x: number, y: number, heading: number, spec: CarSpec = CAR): Car {
    return {
        spec, x, y, heading, vx: 0, vy: 0, spin: 0, wheel: 0, surfaceGrip: 1, surfaceDrag: 0, slip: 0,
        reversing: false, rearLoad: 0, assist: true, drift: null, cool: 0, lock: 0, boost: 0,
    };
}

/** How fast it goes, whichever way it points. */
export const speedOf = (c: Car) => Math.hypot(c.vx, c.vy);

/** Speed along the car's nose (m/s, negative going backwards). */
export function forwardSpeed(c: Car): number {
    return c.vx * Math.cos(c.heading) + c.vy * Math.sin(c.heading);
}

/** The angle (rad) between where the car points and where it goes; 0 when slow. */
export function driftAngle(c: Car): number {
    const v = speedOf(c);
    if (v < 3) return 0;
    const a = Math.atan2(c.vy, c.vx) - c.heading;
    return Math.atan2(Math.sin(a), Math.cos(a));
}
