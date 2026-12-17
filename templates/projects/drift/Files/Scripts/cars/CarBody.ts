import { ClassMetadata, ClassType, NumberRange, RendererBehaviour, SceneEntity } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { forwardSpeed } from "../rules/car";
import { Car } from "./Car";

interface Wheel {
    pivot: SceneEntity;
    roller: SceneEntity;
    steers: boolean;
}

/**
 * Moves the parts of the car: an entity called "Body" leans in the bends, and
 * "Front left", "Front right", "Rear left" and "Rear right" hold the wheels,
 * each with a "Roller" inside.
 */
export class CarBody extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "CarBody", type: ClassType.EntityBehaviour, path: "Drift/Cars",
        description: "Turns the wheels, leans the body and wears the paint.",
    };

    /** Metres. */
    wheelRadius = new NumberRange(0.37, 0.1, 1, 0.01);
    /** The most the body leans. Degrees. */
    lean = new NumberRange(5, 0, 20, 0.5);

    private _body?: SceneEntity;
    private _wheels: Wheel[] = [];
    private _roll = 0;

    constructor() {
        super("CarBody");
    }

    protected override onStart(): void {
        this._body = this.part("Body");
        this._wheels = ["Front left", "Front right", "Rear left", "Rear right"].flatMap((name) => {
            const pivot = this.part(name), roller = pivot && this.family(pivot).find((entity) => entity.name === "Roller");
            return roller ? [{ pivot, roller, steers: name.startsWith("Front") }] : [];
        });
    }

    protected override onUpdate(dt: number): void {
        const { state } = this.parent.getBehaviour(Car)!, speed = forwardSpeed(state), degrees = 180 / Math.PI;
        this._roll = (this._roll + (speed / this.wheelRadius.value) * dt * degrees) % 360;
        const lean = Math.max(-1, Math.min(1, state.spin * speed * 0.04)) * this.lean.value;
        this._body?.transform.setLocalRotation(lean, 0, 0);
        for (const { pivot, roller, steers } of this._wheels) {
            if (steers) pivot.transform.setLocalRotation(0, state.wheel * degrees, 0);
            roller.transform.setLocalRotation(0, 0, -this._roll);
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
