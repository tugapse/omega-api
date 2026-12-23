import { CarSpec } from "./CarSpec";

/**
 * A place and a direction on the plane of the track. The plane has x and y,
 * seen from above (in the scene, y is -z), and a heading is the angle from +x,
 * positive to the left.
 */
export interface CarSpot {
    x: number;
    y: number;
    heading: number;
}

/**
 * How the car is holding the road: on its tyres, in a drift the driver holds
 * with the wheel and the throttle, or spinning after the tail got away.
 */
export type Handling = "grip" | "drift" | "spin";

/** Where a car is and how it moves. `CarPhysics` moves it, step by step. */
export class CarState implements CarSpot {
    /** A slide counts as a drift past this angle (rad) and this speed (m/s). */
    static readonly DRIFT_ANGLE = 0.21;
    static readonly DRIFT_SPEED = 10;
    /** The turbo: pull and top speed times this. */
    static readonly BOOST = 1.3;

    x: number;
    y: number;
    heading: number;
    /** Velocity on the plane (m/s). */
    vx = 0;
    vy = 0;
    /** How fast the car turns (rad/s, positive to the left). */
    spin = 0;
    /** The front wheels' angle (rad, positive to the left). */
    wheel = 0;
    /** The ground under the car: its grip (1 on the road) and its drag (N per m/s). */
    surfaceGrip = 1;
    surfaceDrag = 0;
    /** Going backwards on purpose (the brake held at a standstill). */
    reversing = false;
    /** Turbo time left (s): more pull and a higher top speed while it lasts. */
    boost = 0;
    /** The engine's pull, 0 to 1: it follows the accelerator, a little behind. */
    power = 0;
    handling: Handling = "grip";
    /** Which way the drift goes round: 1 to the left, -1 to the right; and how long it has lasted (s). */
    driftSide = 0;
    driftTime = 0;
    /** Seconds of the spin left, before the tyres take hold again. */
    spinTime = 0;

    constructor(readonly spec: CarSpec = new CarSpec(), spot: CarSpot = { x: 0, y: 0, heading: 0 }) {
        this.x = spot.x;
        this.y = spot.y;
        this.heading = spot.heading;
    }

    /** How fast it goes, whichever way it points (m/s). */
    get speed(): number {
        return Math.hypot(this.vx, this.vy);
    }

    /** Speed along the nose (m/s, negative going backwards). */
    get forwardSpeed(): number {
        return this.vx * Math.cos(this.heading) + this.vy * Math.sin(this.heading);
    }

    /** Speed across the nose (m/s, positive to the left). */
    get sideSpeed(): number {
        return -this.vx * Math.sin(this.heading) + this.vy * Math.cos(this.heading);
    }

    /** The angle (rad) between where the car points and where it goes; 0 when slow. */
    get driftAngle(): number {
        if (this.speed < 3) return 0;
        const angle = Math.atan2(this.vy, this.vx) - this.heading;
        return Math.atan2(Math.sin(angle), Math.cos(angle));
    }

    /** Sideways enough, and fast enough, to count as a drift. */
    get isDrifting(): boolean {
        return Math.abs(this.driftAngle) > CarState.DRIFT_ANGLE && this.speed > CarState.DRIFT_SPEED;
    }

    /** The rear tyres slip: they leave marks, even short of a drift. */
    get isSkidding(): boolean {
        return Math.abs(this.sideSpeed) > 2.5 && this.speed > 4;
    }

    /** The tail got away: the car spins and the driver has lost it for a moment. */
    get isSpinning(): boolean {
        return this.handling === "spin";
    }

    /** How hard (m/s²) the engine can pull at this speed, at full power: it fades out on the way to the top speed. */
    pullAt(speed: number): number {
        const boost = this.boost > 0 ? CarState.BOOST : 1, top = this.spec.topSpeed * boost;
        if (speed >= top) return 0;
        return this.spec.acceleration * boost * Math.min(1, 1.6 * (1 - speed / top));
    }

    /** Sets the velocity from its parts along and across the nose. */
    setVelocity(forward: number, side: number): void {
        const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
        this.vx = forward * cos - side * sin;
        this.vy = forward * sin + side * cos;
    }

    /** Puts it somewhere, stopped. */
    park(spot: CarSpot): void {
        this.x = spot.x;
        this.y = spot.y;
        this.heading = spot.heading;
        this.vx = this.vy = this.spin = this.wheel = this.boost = this.power = 0;
        this.reversing = false;
        this.handling = "grip";
        this.driftSide = this.driftTime = this.spinTime = 0;
    }
}
