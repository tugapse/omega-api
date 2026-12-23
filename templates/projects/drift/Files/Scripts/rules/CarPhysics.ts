import { Ease } from "../core/Ease";
import { CarInput } from "./CarInput";
import { CarState } from "./CarState";

/**
 * Moves a car, one short step at a time. An arcade model, made to be easy to
 * drive:
 *
 * 1. the front wheels turn towards where the driver steers;
 * 2. the car turns as fast as its wheels ask, up to what its tyres can hold;
 * 3. the engine and the brakes push along the nose;
 * 4. the tyres take away the sideways slide, quickly on the road and slowly
 *    with the handbrake on, which lets the tail swing out.
 */
export class CarPhysics {
    /** Seconds of each step: the race always moves the cars by this much. */
    static readonly STEP = 1 / 120;
    /** The turbo: pull and top speed times this. */
    static readonly BOOST = 1.3;
    static readonly GRAVITY = 9.81;
    /** How quickly (1/s) the car's turn follows what the wheels ask. */
    static readonly TURN_RESPONSE = 12;
    /** With the handbrake on, the car turns this much more, and the tyres let it go this much further. */
    static readonly HANDBRAKE_TURN = 1.5;
    static readonly HANDBRAKE_LIMIT = 1.8;

    constructor(readonly car: CarState) { }

    step(input: CarInput, dt = CarPhysics.STEP): void {
        const car = this.car;
        car.boost = Math.max(0, car.boost - dt);
        this.turnWheels(input, dt);
        this.chooseDirection(input);
        this.turnBody(input, dt);
        // Measured after the turn: the velocity still points the old way.
        let forward = car.forwardSpeed;
        let side = car.sideSpeed;
        forward = this.pushAlong(forward, input, dt);
        side = this.holdSideways(side, input, dt);
        car.setVelocity(forward, side);
        car.x += car.vx * dt;
        car.y += car.vy * dt;
    }

    /** The front wheels turn less at speed, at a set rate. */
    private turnWheels(input: CarInput, dt: number): void {
        const car = this.car, spec = car.spec;
        const fast = Ease.clamp(Math.abs(car.forwardSpeed) / spec.topSpeed);
        const lock = Ease.lerp(spec.steering, spec.fastSteering, fast);
        // Steering right (+) turns the wheels to the right (-).
        const wanted = -Ease.clamp(input.steer, -1, 1) * lock;
        car.wheel = Ease.towards(car.wheel, wanted, spec.steerRate * dt);
    }

    /** The brake held at a standstill drives backwards; the throttle ends that. */
    private chooseDirection(input: CarInput): void {
        const car = this.car, forward = car.forwardSpeed;
        if (input.throttle > 0.05) car.reversing = false;
        else if (input.brake > 0.05 && forward < 0.5) car.reversing = true;
        if (input.brake < 0.05 && forward > -0.5) car.reversing = false;
    }

    /** The turn the wheels ask for (a bicycle model), held to what the tyres can give. */
    private turnBody(input: CarInput, dt: number): void {
        const car = this.car, spec = car.spec, forward = car.forwardSpeed;
        let wanted = (forward * Math.tan(car.wheel)) / spec.wheelbase;
        let most = (spec.cornering * CarPhysics.GRAVITY * car.surfaceGrip) / Math.max(Math.abs(forward), 3);
        if (input.handbrake && Math.abs(forward) > 5) {
            wanted *= CarPhysics.HANDBRAKE_TURN;
            most *= CarPhysics.HANDBRAKE_LIMIT;
        }
        wanted = Ease.clamp(wanted, -most, most);
        car.spin += (wanted - car.spin) * Ease.follow(CarPhysics.TURN_RESPONSE, dt);
        car.heading += car.spin * dt;
    }

    /** The engine, the brakes and the drag, along the nose. */
    private pushAlong(forward: number, input: CarInput, dt: number): number {
        const car = this.car, spec = car.spec;
        const boost = car.boost > 0 ? CarPhysics.BOOST : 1;
        if (car.reversing) {
            forward = Ease.towards(forward, -spec.reverseSpeed * input.brake, spec.acceleration * 0.6 * dt);
        } else {
            const top = spec.topSpeed * boost;
            if (input.throttle > 0 && forward < top) {
                // Full pull from a standstill, fading out on the way to the top speed.
                const pull = spec.acceleration * boost * Math.min(1, 1.6 * (1 - forward / top));
                forward += pull * input.throttle * dt;
            }
            if (input.brake > 0) forward = Ease.towards(forward, 0, spec.braking * input.brake * dt);
        }
        if (input.handbrake) forward = Ease.towards(forward, 0, spec.braking * 0.25 * dt);
        if (input.throttle < 0.05 && !car.reversing) forward = Ease.towards(forward, 0, spec.coasting * dt);
        // The ground off the road holds the car back.
        return Ease.towards(forward, 0, (car.surfaceDrag / spec.mass) * Math.abs(forward) * dt);
    }

    /** The tyres take the sideways slide away; on worse ground, and with the handbrake, more slowly. */
    private holdSideways(side: number, input: CarInput, dt: number): number {
        const spec = this.car.spec;
        const grip = (input.handbrake ? spec.handbrakeGrip : spec.sideGrip) * this.car.surfaceGrip;
        return side * Math.exp(-grip * dt);
    }
}
