import { ClassMetadata, ClassType, PhysicsWorld, range, ScriptBehaviour } from "omega-game-engine";

/** How finely the physics of this scene runs. */
export class PhysicsSettings extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PhysicsSettings", type: ClassType.EntityBehaviour, path: "Physics",
        description: "Physics steps per second. Small, fast things (pins, a ball) need more than the usual 60.",
    };

    @range(30, 240, 10)
    stepsPerSecond = 120;

    protected override onStart(): void {
        const world = PhysicsWorld.main;
        if (!world) return;
        world.fixedTimeStep = 1 / this.stepsPerSecond;
        world.maxSubSteps = Math.ceil(this.stepsPerSecond / 15);
    }
}
