import { Smooth } from "omega-game-engine";
import { CarInput } from "./CarInput";
import { CarState } from "./CarState";
import { DriftHandling } from "./DriftHandling";

/**
 * Moves a car, one short step at a time. An arcade model, made to be easy to
 * drive:
 *
 * 1. the front wheels turn towards where the driver steers;
 * 2. the car turns as fast as its wheels ask, up to what its tyres can hold;
 * 3. the engine and the brakes push along the nose;
 * 4. the tyres take away the sideways slide, quickly on the road and slowly
 *    with the handbrake on, which lets the tail swing out.
 *
 * Once the tail is far enough out, `DriftHandling` takes over until the
 * tyres hold again. The engine's pull follows the accelerator a little
 * behind, in both cases.
 */
export class CarPhysics {
    /** Seconds of each step: the race always moves the cars by this much. */
    static readonly STEP = 1 / 120;
    /** The turbo: pull and top speed times this. */
    static readonly BOOST = CarState.BOOST;
    static readonly GRAVITY = 9.81;
    /** How quickly (1/s) the car's turn follows what the wheels ask. */
    static readonly TURN_RESPONSE = 12;
    /** With the handbrake on, the car turns this much more, and the tyres let it go this much further. */
    static readonly HANDBRAKE_TURN = 1.5;
    static readonly HANDBRAKE_LIMIT = 1.8;

    private readonly _drifting: DriftHandling;

    constructor(readonly car: CarState) {
        this._drifting = new DriftHandling(car);
    }

    step(input: CarInput, dt = CarPhysics.STEP): void {
        const car = this.car;
        car.boost = Math.max(0, car.boost - dt);
        this.revEngine(input, dt);
        this.turnWheels(input, dt);
        if (car.handling === "drift") this._drifting.drift(input, dt);
        else if (car.handling === "spin") this._drifting.spinning(input, dt);
        else this.grip(input, dt);
        car.x += car.vx * dt;
        car.y += car.vy * dt;
    }

    /** On the tyres: the car goes where its wheels point, until the handbrake swings the tail into a drift. */
    private grip(input: CarInput, dt: number): void {
        const car = this.car;
        this.chooseDirection(input);
        this.turnBody(input, dt);
        // Measured after the turn: the velocity still points the old way.
        let forward = car.forwardSpeed;
        let side = car.sideSpeed;
        forward = this.pushAlong(forward, input, dt);
        side = this.holdSideways(side, input, dt);
        car.setVelocity(forward, side);
        this._drifting.tryStart(input);
    }

    /**
     * The engine's pull goes up quickly with the accelerator (slowly in a
     * drift), and down slowly when it is let go; the brake cuts it.
     */
    private revEngine(input: CarInput, dt: number): void {
        const car = this.car, spec = car.spec;
        const target = car.reversing || input.brake > 0.05 ? 0 : Smooth.clamp(input.throttle);
        const rise = car.handling === "drift" ? spec.driftPowerRise : spec.powerRise;
        const rate = input.brake > 0.05 ? spec.powerRise : target > car.power ? rise : spec.powerFall;
        car.power = Smooth.towards(car.power, target, rate * dt);
    }

    /** The front wheels turn less at speed, at a set rate. */
    private turnWheels(input: CarInput, dt: number): void {
        const car = this.car, spec = car.spec;
        const lock = spec.lockAt(car.forwardSpeed);
        // Steering right (+) turns the wheels to the right (-).
        const wanted = -Smooth.clamp(input.steer, -1, 1) * lock;
        car.wheel = Smooth.towards(car.wheel, wanted, spec.steerRate * dt);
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
        wanted = Smooth.clamp(wanted, -most, most);
        car.spin += (wanted - car.spin) * Smooth.follow(CarPhysics.TURN_RESPONSE, dt);
        car.heading += car.spin * dt;
    }

    /** The engine, the brakes and the drag, along the nose. */
    private pushAlong(forward: number, input: CarInput, dt: number): number {
        const car = this.car, spec = car.spec;
        if (car.reversing) {
            forward = Smooth.towards(forward, -spec.reverseSpeed * input.brake, spec.acceleration * 0.6 * dt);
        } else {
            forward += car.pullAt(Math.max(0, forward)) * car.power * dt;
            if (input.brake > 0) forward = Smooth.towards(forward, 0, spec.braking * input.brake * dt);
        }
        if (input.handbrake) forward = Smooth.towards(forward, 0, spec.braking * 0.25 * dt);
        if (car.power < 0.05 && !car.reversing) forward = Smooth.towards(forward, 0, spec.coasting * dt);
        // The ground off the road holds the car back.
        return Smooth.towards(forward, 0, (car.surfaceDrag / spec.mass) * Math.abs(forward) * dt);
    }

    /** The tyres take the sideways slide away; on worse ground, and with the handbrake, more slowly. */
    private holdSideways(side: number, input: CarInput, dt: number): number {
        const spec = this.car.spec;
        const grip = (input.handbrake ? spec.handbrakeGrip : spec.sideGrip) * this.car.surfaceGrip;
        return side * Math.exp(-grip * dt);
    }
}
