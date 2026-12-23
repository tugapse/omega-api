import { ClassMetadata, ClassType, header, range, RendererBehaviour, SceneEntity, tooltip, unit } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Car } from "./Car";

const DEGREES = 180 / Math.PI;

/** A wheel of the model: the pivot turns to steer, the roller inside it rolls. */
class Wheel {
    constructor(readonly pivot: SceneEntity, readonly roller: SceneEntity, readonly steers: boolean) { }
}

/**
 * Moves the parts of the car model: an entity called "Body" leans in the
 * bends, and "Front left", "Front right", "Rear left" and "Rear right" hold
 * the wheels, each with a "Roller" inside.
 */
export class CarBody extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "CarBody", type: ClassType.EntityBehaviour, path: "Drift/Cars",
        description: "Turns the wheels, leans the body and wears the paint.",
    };

    @header("Model")
    @unit("m") @range(0.1, 1, 0.01)
    wheelRadius = 0.37;

    @tooltip("The most the body leans in a bend.")
    @unit("°") @range(0, 20, 0.5)
    lean = 5;

    private _body?: SceneEntity;
    private _wheels: Wheel[] = [];
    private _roll = 0;

    constructor() {
        super("CarBody");
    }

    protected override onStart(): void {
        this._body = this.part("Body");
        for (const name of ["Front left", "Front right", "Rear left", "Rear right"]) {
            const pivot = this.part(name);
            const roller = pivot && this.family(pivot).find((entity) => entity.name === "Roller");
            if (pivot && roller) this._wheels.push(new Wheel(pivot, roller, name.startsWith("Front")));
        }
    }

    protected override onUpdate(dt: number): void {
        const car = this.parent.getBehaviour(Car)!.state;
        const speed = car.forwardSpeed;
        this._roll = (this._roll + (speed / this.wheelRadius) * dt * DEGREES) % 360;
        const lean = Math.max(-1, Math.min(1, car.spin * speed * 0.04)) * this.lean;
        this._body?.transform.setLocalRotation(lean, 0, 0);
        for (const wheel of this._wheels) {
            if (wheel.steers) wheel.pivot.transform.setLocalRotation(0, car.wheel * DEGREES, 0);
            wheel.roller.transform.setLocalRotation(0, 0, -this._roll);
        }
    }

    /** Paints the parts whose material is called "Paint". */
    paint(r: number, g: number, b: number): void {
        for (const entity of this.family()) {
            for (const renderer of entity.getBehaviours(RendererBehaviour)) {
                const material = renderer.shader?.material;
                if (material?.name === "Paint") material.color.set(r, g, b, 1);
            }
        }
    }
}
