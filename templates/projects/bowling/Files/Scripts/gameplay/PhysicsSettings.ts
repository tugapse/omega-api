import { ClassMetadata, ClassType, NumberRange, PhysicsWorld } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";

/** How finely the physics of this scene runs. */
export class PhysicsSettings extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "PhysicsSettings", type: ClassType.EntityBehaviour, path: "Physics",
        description: "Physics steps per second. Small, fast things (pins, a ball) need more than the usual 60.",
    };

    stepsPerSecond = new NumberRange(120, 30, 240, 10);

    constructor() {
        super("PhysicsSettings");
    }

    protected override onStart(): void {
        const world = PhysicsWorld.main;
        if (!world) return;
        world.fixedTimeStep = 1 / this.stepsPerSecond.value;
        world.maxSubSteps = Math.ceil(this.stepsPerSecond.value / 15);
    }
}
