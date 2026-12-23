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

    /** Radius (m) of the car against the walls. */
    radius = 1.05;

    constructor(values: Partial<CarSpec> = {}) {
        Object.assign(this, values);
    }

    /** A copy with some numbers changed. */
    with(values: Partial<CarSpec>): CarSpec {
        return new CarSpec({ ...this, ...values });
    }
}
