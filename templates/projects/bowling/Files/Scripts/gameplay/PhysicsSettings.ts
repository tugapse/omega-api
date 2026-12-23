import { ClassMetadata, ClassType, NumberRange, PhysicsWorld, ScriptBehaviour } from "omega-game-engine";

/** How finely the physics of this scene runs. */
export class PhysicsSettings extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PhysicsSettings", type: ClassType.EntityBehaviour, path: "Physics",
        description: "Physics steps per second. Small, fast things (pins, a ball) need more than the usual 60.",
    };

    stepsPerSecond = new NumberRange(120, 30, 240, 10);

    protected override onStart(): void {
        const world = PhysicsWorld.main;
        if (!world) return;
        world.fixedTimeStep = 1 / this.stepsPerSecond.value;
        world.maxSubSteps = Math.ceil(this.stepsPerSecond.value / 15);
    }
}
