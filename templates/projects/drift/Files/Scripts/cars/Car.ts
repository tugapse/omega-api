import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Car as CarState, makeCar } from "../rules/car";
import { CAR, CarSpec } from "../rules/carSpec";

/** Where a car starts, on the plane of the track. */
export interface CarSpot {
    x: number;
    y: number;
    heading: number;
}

/** A car: how it drives, and where it is. The race moves it by the rules in `rules/carPhysics`. */
export class Car extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Car", type: ClassType.EntityBehaviour, path: "Drift/Cars",
        description: "How this car drives. The race puts it on the track.",
    };

    /** Kilograms. */
    mass = new NumberRange(900, 400, 3000, 10);
    /** The engine's power (kW), and its push at low speed (kN). */
    power = new NumberRange(120, 40, 500, 5);
    push = new NumberRange(11, 4, 40, 0.5);
    /** Km/h. */
    topSpeed = new NumberRange(122, 60, 300, 1);
    /** kN. */
    brakes = new NumberRange(11, 4, 40, 0.5);
    /** The tyres' grip. A little more at the back keeps the car from spinning. */
    frontGrip = new NumberRange(1, 0.4, 2, 0.01);
    rearGrip = new NumberRange(1.1, 0.4, 2, 0.01);
    /** The rear's with the handbrake on. */
    handbrakeGrip = new NumberRange(0.45, 0.1, 1, 0.01);
    /** The most the wheels turn, standing still and at top speed. Degrees. */
    steering = new NumberRange(34, 10, 60, 1);
    fastSteering = new NumberRange(12.6, 2, 45, 0.1);

    private _state: CarState = makeCar(0, 0, 0);

    constructor() {
        super("Car");
    }

    get state(): CarState {
        return this._state;
    }

    /** Puts it somewhere, stopped. */
    park({ x, y, heading }: CarSpot): void {
        this._state = makeCar(x, y, heading, this.spec);
        this.show();
    }

    private get spec(): CarSpec {
        const mass = this.mass.value, radians = Math.PI / 180;
        return {
            ...CAR, mass, inertia: CAR.inertia * (mass / CAR.mass), drive: this.push.value * 1000, power: this.power.value * 1000,
            top: this.topSpeed.value / 3.6, brake: this.brakes.value * 1000,
            gripFront: this.frontGrip.value, gripRear: this.rearGrip.value, gripHandbrake: this.handbrakeGrip.value,
            steerLow: this.steering.value * radians, steerHigh: this.fastSteering.value * radians,
        };
    }

    /** Moves the entity to where the car is. */
    show(): void {
        const { x, y, heading } = this._state;
        this.transform.setLocalPosition(x, 0, -y);
        this.transform.setLocalRotation(0, (heading * 180) / Math.PI, 0);
    }
}
