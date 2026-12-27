import { Smooth } from "omega-game-engine";
import { CarInput } from "./CarInput";
import { CarState } from "./CarState";

const DEGREES = Math.PI / 180;

/**
 * The car in a drift, and spinning after one.
 *
 * A handbrake slide becomes a drift. From then on the driver holds it:
 *
 * - the slide angle goes towards the one the driver asks for: more with the
 *   throttle and with the wheel into the bend, less with the wheel out of it
 *   (countersteering) and off the throttle;
 * - the tyres pull the car round the bend, a little less at full throttle;
 * - the engine pushes along the nose, which points into the bend: the
 *   throttle carries the car on and round, not only out of the bend;
 * - off the throttle the angle closes whatever the wheel does, and once it
 *   is small the tyres take hold: back to grip;
 * - past the car's spin angle the tail is gone: the car spins for a moment;
 * - with the wheel turned the other way, a flick of the handbrake swings the
 *   tail across into a drift round the other way (a transition).
 */
export class DriftHandling {
    static readonly GRAVITY = 9.81;
    /** A handbrake slide past this angle (rad) becomes a drift; a drift under the other one ends. */
    static readonly START_ANGLE = 8 * DEGREES;
    static readonly END_ANGLE = 9 * DEGREES;
    /** Slower than this (m/s), a drift ends. */
    static readonly END_SPEED = 7;
    /** The angle with no throttle and the wheel straight: under the end angle, so lifting ends the drift. */
    static readonly REST_ANGLE = 3 * DEGREES;
    /** A new drift starts on at most this much throttle: holding the key opens it from there. */
    static readonly START_POWER = 0.4;
    /** Off the throttle, the wheel keeps only this much of its say on the angle, so lifting always ends the drift. */
    static readonly IDLE_STEER = 0.2;
    /** What the handbrake adds to the angle, held in a drift. */
    static readonly HANDBRAKE_ANGLE = 10 * DEGREES;
    /** How quickly (1/s) the angle goes to the one asked for: slowly outwards, quickly back. */
    static readonly WIDEN_RATE = 1.6;
    static readonly CLOSE_RATE = 3.5;
    /** The fastest (rad/s) the tail swings out, so it never kicks; and across, in a transition. */
    static readonly MOST_SWING = 60 * DEGREES;
    static readonly SWITCH_SWING = 140 * DEGREES;
    /** Steering out of the bend weighs this much more than steering into it; the brake takes up to this much angle away. */
    static readonly COUNTER_STEER = 1.5;
    static readonly BRAKE_ANGLE = 20 * DEGREES;
    /** How far (-1 to 1) the wheel must be turned out of the bend for the handbrake to start a transition. */
    static readonly SWITCH_STEER = 0.6;
    /** The tyres take this long (s) to bite fully in a new drift, starting from this much of their pull. */
    static readonly BITE_TIME = 0.4;
    static readonly FIRST_BITE = 0.3;
    /** Speed (m/s²) the tyres scrub off sliding fully sideways. */
    static readonly SCRUB = 4;
    /** How long a spin lasts (s), and how quickly (1/s) it slows down. */
    static readonly SPIN_TIME = 1.2;
    static readonly SPIN_FADE = 1.4;
    /** How fast (rad/s) the car at least turns as the tail gets away. */
    static readonly SPIN_RATE = 3.2;
    /** How quickly (1/s) the tyres stop the slide while spinning. */
    static readonly SPIN_GRIP = 1.5;

    /** Swinging across into a drift the other way: the tail has not come round yet. */
    private _switching = false;

    constructor(readonly car: CarState) { }

    /** Starts a drift if the handbrake has swung the tail out far enough. */
    tryStart(input: CarInput): boolean {
        const car = this.car, angle = car.driftAngle;
        if (car.handling !== "grip" || !input.handbrake || car.reversing) return false;
        if (car.speed < CarState.DRIFT_SPEED || Math.abs(angle) < DriftHandling.START_ANGLE) return false;
        car.handling = "drift";
        car.driftTime = 0;
        this._switching = false;
        car.power = Math.min(car.power, DriftHandling.START_POWER);
        // Sliding to the right of the nose (a negative angle) is a drift round to the left.
        car.driftSide = angle < 0 ? 1 : -1;
        return true;
    }

    /** One step of the drift. */
    drift(input: CarInput, dt: number): void {
        const car = this.car, spec = car.spec;
        if (this.wantsSwitch(input)) this.switchSide();
        const side = car.driftSide, speed = car.speed;
        // The angle out of the bend: positive while the drift holds.
        const angle = -side * car.driftAngle;
        if (this._switching && angle > DriftHandling.END_ANGLE) this._switching = false;
        // A knock (a wall, another car) has thrown the slide the other way, or too far.
        if (angle < -DriftHandling.END_ANGLE && !this._switching) return this.end();
        if (angle > spec.spinAngle) return this.spinOut();
        const wanted = this.wantedAngle(input);
        const rate = wanted > angle ? DriftHandling.WIDEN_RATE * (this._switching ? 2 : 1) : DriftHandling.CLOSE_RATE;
        let change = (wanted - angle) * Smooth.follow(rate, dt);
        change = Math.min(change, (this._switching ? DriftHandling.SWITCH_SWING : DriftHandling.MOST_SWING) * dt);
        const nextAngle = angle + change;

        // The tyres pull the car's path round the bend; at full throttle, less.
        // A new drift's tyres bite little by little, so the car does not lurch into it.
        car.driftTime += dt;
        const bite = Smooth.lerp(DriftHandling.FIRST_BITE, 1, Smooth.step(0, 1, Smooth.clamp(car.driftTime / DriftHandling.BITE_TIME)));
        const cornering = bite * Smooth.lerp(spec.driftCornering, spec.poweredCornering, car.power);
        const pull = (cornering * DriftHandling.GRAVITY * car.surfaceGrip) / Math.max(speed, 3);
        let path = Math.atan2(car.vy, car.vx) + side * pull * dt;
        const heading = path + side * nextAngle;
        // Turned by the smallest step, so the heading never jumps a whole turn.
        const turn = Math.atan2(Math.sin(heading - car.heading), Math.cos(heading - car.heading));
        car.heading += turn;
        car.spin = turn / dt;

        // The engine pushes along the nose: on, and into the bend.
        const thrust = car.pullAt(speed) * car.power * dt;
        const vx = Math.cos(path) * speed + Math.cos(heading) * thrust;
        const vy = Math.sin(path) * speed + Math.sin(heading) * thrust;
        path = Math.atan2(vy, vx);
        const newSpeed = this.slowDown(input, Math.hypot(vx, vy), nextAngle, dt);
        car.vx = Math.cos(path) * newSpeed;
        car.vy = Math.sin(path) * newSpeed;

        if (nextAngle > spec.spinAngle) this.spinOut();
        else if (newSpeed < DriftHandling.END_SPEED) this.end();
        // Not while the drift is still starting or swinging across: it is under the end angle then.
        else if (nextAngle < DriftHandling.END_ANGLE && car.driftTime > DriftHandling.BITE_TIME && !this._switching) this.end();
    }

    /** The handbrake with the wheel turned well out of the bend, once the drift has settled. */
    private wantsSwitch(input: CarInput): boolean {
        if (!input.handbrake || this._switching || this.car.driftTime < DriftHandling.BITE_TIME) return false;
        return this.wheelInto() < -DriftHandling.SWITCH_STEER;
    }

    /** A drift round the other way: the tail swings across, and the tyres bite again little by little. */
    private switchSide(): void {
        const car = this.car;
        car.driftSide = -car.driftSide;
        car.driftTime = 0;
        this._switching = true;
    }

    /** The wheel, -1 (out of the bend) to 1 (into it). */
    private wheelInto(): number {
        const car = this.car;
        return Smooth.clamp((car.wheel / car.spec.lockAt(car.forwardSpeed)) * car.driftSide, -1, 1);
    }

    /** One step of a spin: the car turns on, slowing, whatever the driver does. */
    spinning(input: CarInput, dt: number): void {
        const car = this.car, spec = car.spec;
        car.spin *= Math.exp(-DriftHandling.SPIN_FADE * dt);
        car.heading += car.spin * dt;
        let forward = car.forwardSpeed, side = car.sideSpeed;
        forward = Smooth.towards(forward, 0, (spec.coasting + spec.braking * input.brake) * dt);
        side *= Math.exp(-DriftHandling.SPIN_GRIP * car.surfaceGrip * dt);
        car.setVelocity(forward, side);
        car.spinTime -= dt;
        if (car.spinTime <= 0) this.end();
    }

    /** The angle the driver asks for, with the throttle, the wheel and the handbrake. */
    private wantedAngle(input: CarInput): number {
        const car = this.car, spec = car.spec, into = this.wheelInto();
        // Into the bend the wheel needs the throttle to hold the angle; out of it, it always works, and harder.
        const steering = into > 0
            ? spec.steerAngle * into * Smooth.lerp(DriftHandling.IDLE_STEER, 1, car.power)
            : spec.steerAngle * into * DriftHandling.COUNTER_STEER;
        const wanted = DriftHandling.REST_ANGLE
            + spec.throttleAngle * car.power
            + steering
            - DriftHandling.BRAKE_ANGLE * input.brake
            + (input.handbrake ? DriftHandling.HANDBRAKE_ANGLE : 0);
        return Math.max(0, wanted);
    }

    /** The slide scrubs speed off, and so do the brakes and the ground. */
    private slowDown(input: CarInput, speed: number, angle: number, dt: number): number {
        const car = this.car, spec = car.spec;
        speed -= DriftHandling.SCRUB * Math.sin(angle) * dt;
        if (car.power < 0.05) speed -= spec.coasting * dt;
        if (input.brake > 0) speed -= spec.braking * input.brake * dt;
        if (input.handbrake) speed -= spec.braking * 0.25 * dt;
        speed -= (car.surfaceDrag / spec.mass) * speed * dt;
        return Math.max(0, speed);
    }

    /** The tail gets away: the car whips round into the bend. */
    private spinOut(): void {
        const car = this.car;
        car.spin = car.driftSide * Math.max(Math.abs(car.spin), DriftHandling.SPIN_RATE);
        car.handling = "spin";
        car.spinTime = DriftHandling.SPIN_TIME;
    }

    /** Back on the tyres. */
    private end(): void {
        this._switching = false;
        this.car.handling = "grip";
        this.car.driftSide = 0;
        this.car.spinTime = 0;
    }
}
