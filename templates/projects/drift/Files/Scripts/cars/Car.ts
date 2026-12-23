import { ClassMetadata, ClassType, header, range, ScriptBehaviour, tooltip, unit } from "omega-game-engine";
import { CarInput } from "../rules/CarInput";
import { CarPhysics } from "../rules/CarPhysics";
import { CarSpec } from "../rules/CarSpec";
import { CarSpot, CarState } from "../rules/CarState";

const RADIANS = Math.PI / 180;
const KMH = 1 / 3.6;

/**
 * A car: how it drives, and where it is. The race moves it with `drive`, a
 * fixed step at a time, and `show` puts the entity where the car is, between
 * its last two steps, so it moves smoothly whatever the frame rate.
 */
export class Car extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Car", type: ClassType.EntityBehaviour, path: "Drift/Cars",
        description: "How this car drives. The race puts it on the track.",
    };

    @header("Engine")
    @tooltip("In a knock, the heavier car is pushed less.")
    @unit("kg") @range(400, 3000, 10)
    mass = 900;

    @tooltip("How hard the car pulls from a standstill. It fades out on the way to the top speed.")
    @unit("m/s²") @range(2, 20, 0.5)
    acceleration = 8;

    @unit("km/h") @range(60, 300, 1)
    topSpeed = 122;

    @tooltip("How long the engine keeps pulling after the accelerator is let go, so a drift does not die at once.")
    @unit("s") @range(0.1, 2, 0.05)
    throttleFade = 0.6;

    @header("Brakes")
    @unit("m/s²") @range(4, 40, 0.5)
    braking = 16;

    @tooltip("The fastest it goes backwards, with the brake held at a standstill.")
    @unit("km/h") @range(5, 60, 1)
    reverseSpeed = 29;

    @header("Steering")
    @tooltip("How far the front wheels turn standing still. They turn less as the car goes faster.")
    @unit("°") @range(10, 60, 1)
    steering = 34;

    @tooltip("How far the front wheels turn at top speed.")
    @unit("°") @range(1, 30, 0.1)
    fastSteering = 5.7;

    @tooltip("How quickly the front wheels turn to where the driver steers.")
    @unit("°/s") @range(60, 720, 10)
    steerSpeed = 230;

    @header("Tyres")
    @tooltip("The most sideways pull the tyres give: how fast the car can take a bend.")
    @unit("g") @range(0.5, 3, 0.05)
    cornering = 1.3;

    @tooltip("How quickly the tyres stop a sideways slide. Lower lets the car slide more.")
    @unit("1/s") @range(1, 30, 0.5)
    sideGrip = 10;

    @tooltip("The same, with the handbrake on: low lets the tail swing out.")
    @unit("1/s") @range(0.2, 10, 0.1)
    handbrakeGrip = 1.2;

    @header("Drift")
    @tooltip("How long the throttle takes to open fully in a drift. Holding the key feeds it in; letting go takes it away.")
    @unit("s") @range(0.1, 3, 0.05)
    throttleBuild = 0.8;

    @tooltip("The slide angle full throttle adds in a drift: more throttle, more angle.")
    @unit("°") @range(5, 80, 1)
    throttleAngle = 50;

    @tooltip("The slide angle the wheel adds steering into the bend, or takes away steering out of it.")
    @unit("°") @range(0, 45, 1)
    steerAngle = 22;

    @tooltip("Past this slide angle the tail gets away and the car spins.")
    @unit("°") @range(30, 90, 1)
    spinAngle = 65;

    @tooltip("How hard the tyres pull the car round the bend in a drift, off the throttle.")
    @unit("g") @range(0.3, 3, 0.05)
    driftCornering = 1.35;

    @tooltip("The same at full throttle: lower than the one above, so more throttle is a wider line.")
    @unit("g") @range(0.3, 3, 0.05)
    poweredCornering = 0.85;

    private _state = new CarState();
    private _physics = new CarPhysics(this._state);
    /** Where it was before its last step, to show it between the two. */
    private _before: CarSpot = { x: 0, y: 0, heading: 0 };
    private _shown: CarSpot = { x: 0, y: 0, heading: 0 };

    get state(): CarState {
        return this._state;
    }

    /** Where the entity is shown: what a camera should follow. */
    get shown(): CarSpot {
        return this._shown;
    }

    /** Puts it somewhere, stopped. */
    park(spot: CarSpot): void {
        this._state = new CarState(this.spec(), spot);
        this._physics = new CarPhysics(this._state);
        this._before = { ...spot };
        this.show(1);
    }

    /** Moves the car one step with these controls. */
    drive(input: CarInput): void {
        const { x, y, heading } = this._state;
        this._before = { x, y, heading };
        this._physics.step(input);
    }

    /** Moves the entity to the car, `between` (0 to 1) its last two steps. */
    show(between: number): void {
        const before = this._before, now = this._state;
        const turn = Math.atan2(Math.sin(now.heading - before.heading), Math.cos(now.heading - before.heading));
        this._shown = {
            x: before.x + (now.x - before.x) * between,
            y: before.y + (now.y - before.y) * between,
            heading: before.heading + turn * between,
        };
        this.transform.setLocalPosition(this._shown.x, 0, -this._shown.y);
        this.transform.setLocalRotation(0, this._shown.heading / RADIANS, 0);
    }

    /** The inspector's numbers in the units of the rules. */
    private spec(): CarSpec {
        return new CarSpec({
            mass: this.mass,
            acceleration: this.acceleration,
            topSpeed: this.topSpeed * KMH,
            braking: this.braking,
            reverseSpeed: this.reverseSpeed * KMH,
            steering: this.steering * RADIANS,
            fastSteering: this.fastSteering * RADIANS,
            steerRate: this.steerSpeed * RADIANS,
            cornering: this.cornering,
            sideGrip: this.sideGrip,
            handbrakeGrip: this.handbrakeGrip,
            powerFall: 1 / this.throttleFade,
            driftPowerRise: 1 / this.throttleBuild,
            throttleAngle: this.throttleAngle * RADIANS,
            steerAngle: this.steerAngle * RADIANS,
            spinAngle: this.spinAngle * RADIANS,
            driftCornering: this.driftCornering,
            poweredCornering: this.poweredCornering,
        });
    }
}
