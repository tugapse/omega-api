export interface CarSpec {
    /** Mass (kg) and how hard it is to spin (kg·m²). */
    mass: number;
    inertia: number;
    /** From the centre of mass to the front and the rear axle (m). */
    front: number;
    rear: number;
    /** Most drive force (N), the engine's power (W), and the top speed (m/s), a soft limiter. */
    drive: number;
    power: number;
    top: number;
    /** Brake force (N), and the drive in reverse (share of `drive`). */
    brake: number;
    reverse: number;
    /** Tyre grip (μ) front and rear, and the rear's with the handbrake on. */
    gripFront: number;
    gripRear: number;
    gripHandbrake: number;
    /** Side force per radian of slip, per newton of load (cornering stiffness). */
    stiffness: number;
    /** Air drag (N per (m/s)²) and rolling resistance (N per m/s). */
    drag: number;
    rolling: number;
    /** Most the front wheels turn (rad) standing still and at top speed. */
    steerLow: number;
    steerHigh: number;
    /** How fast (rad/s) the wheels turn towards where the player steers. */
    steerRate: number;
    /** Radius (m) of the circle the car is to the walls. */
    radius: number;
    /**
     * Help to hold a slide: past `assistFrom` (rad) of drift angle a torque
     * (N·m per rad) turns the nose back towards where the car goes, so a slide
     * is held with the throttle and not lost into a spin.
     */
    assistFrom: number;
    assist: number;
}

/** The first car: small, light and willing to slide. */
export const CAR: CarSpec = {
    mass: 900,
    inertia: 1100,
    front: 1.05,
    rear: 1.15,
    drive: 11000,
    power: 120000,
    top: 34,
    brake: 11000,
    reverse: 0.4,
    gripFront: 1.0,
    gripRear: 1.1,
    gripHandbrake: 0.45,
    stiffness: 12,
    drag: 0.9,
    rolling: 18,
    steerLow: 0.6,
    steerHigh: 0.22,
    steerRate: 3.2,
    radius: 1.05,
    assistFrom: 0.5,
    assist: 9000,
};
