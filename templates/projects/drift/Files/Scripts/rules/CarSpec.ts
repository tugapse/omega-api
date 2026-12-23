const DEGREES = Math.PI / 180;

/**
 * How a car drives, in metres, seconds and radians. The `Car` behaviour makes
 * one from the numbers in its inspector.
 */
export class CarSpec {
    /** Kilograms: in a knock, the heavier car is pushed less. */
    mass = 900;

    /** Metres per second² from a standstill, falling off towards the top speed. */
    acceleration = 8;
    /** Metres per second. */
    topSpeed = 34;

    /** Metres per second² of the brakes. */
    braking = 16;
    /** The fastest it goes backwards (m/s). */
    reverseSpeed = 8;
    /** Metres per second² it loses rolling with the pedals let go. */
    coasting = 1.2;
    /**
     * How quickly (1/s) the engine's pull follows the accelerator: when it is
     * pressed, and when it is let go. The engine keeps pulling for a moment
     * after the foot comes off, so a drift does not die at once.
     */
    powerRise = 6;
    powerFall = 1 / 0.6;
    /**
     * In a drift the throttle is fed in slowly (1/s), so on a keyboard holding
     * the key opens it bit by bit, and letting go closes it bit by bit.
     */
    driftPowerRise = 1 / 0.8;

    /** From the front wheels to the rear ones (m): a shorter car turns tighter. */
    wheelbase = 2.4;
    /** How far the front wheels turn standing still and at top speed (rad). */
    steering = 0.6;
    fastSteering = 0.1;
    /** How fast the front wheels turn towards where the driver steers (rad/s). */
    steerRate = 4;

    /** The most sideways pull the tyres give, in g: how fast the car takes a bend. */
    cornering = 1.3;
    /** How quickly (1/s) the tyres stop a sideways slide: on the road, and with the handbrake on. */
    sideGrip = 10;
    handbrakeGrip = 1.2;

    /**
     * In a drift, the slide angle (rad) is what the driver asks for: full
     * throttle adds `throttleAngle`, and the wheel adds `steerAngle` steering
     * into the bend, or takes it away steering out of it. Past `spinAngle`
     * the tail is gone and the car spins.
     */
    throttleAngle = 50 * DEGREES;
    steerAngle = 22 * DEGREES;
    spinAngle = 65 * DEGREES;
    /** The sideways pull (g) of the tyres in a drift, off the throttle and at full throttle: lower is a wider line. */
    driftCornering = 1.35;
    poweredCornering = 0.85;

    /** Radius (m) of the car against the walls. */
    radius = 1.05;

    constructor(values: Partial<CarSpec> = {}) {
        Object.assign(this, values);
    }

    /** How far the front wheels turn at this speed (rad): less, the faster the car goes. */
    lockAt(speed: number): number {
        const fast = Math.min(1, Math.abs(speed) / this.topSpeed);
        return this.steering + (this.fastSteering - this.steering) * fast;
    }

    /** A copy with some numbers changed. */
    with(values: Partial<CarSpec>): CarSpec {
        return new CarSpec({ ...this, ...values });
    }
}
