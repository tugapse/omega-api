import { ClassMetadata, ClassType, NumberRange, PhysicsWorld, Prefabs, SceneEntity, ScriptBehaviour, Smooth } from "omega-game-engine";
import { ObstacleKind, ObstacleSpec } from "../../rules/obstacleLanes";
import { Ball } from "../Ball";
import { Obstacle } from "./Obstacle";

/** Puts the obstacles of a level on the lane, from prefabs, and moves them in step with the physics. */
export class ObstacleCourse extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "ObstacleCourse", type: ClassType.EntityBehaviour, path: "Bowling/Obstacles",
        description: "Builds the lanes of the obstacle mode from these prefabs.",
    };

    postPrefab = "";
    bumperPrefab = "";
    sliderPrefab = "";
    spinnerPrefab = "";
    windPrefab = "";
    /** Seconds to rise from under the lane, or sink. */
    riseTime = new NumberRange(0.9, 0.1, 3, 0.05);

    private _ball!: Ball;
    private _layout: readonly ObstacleSpec[] = [];
    private _obstacles: Obstacle[] = [];
    private _clock = 0;
    private _raised = 0;
    private _target = 1;

    protected override onStart(): void {
        this._ball = this.need(Ball);
        this.own(PhysicsWorld.main!.onBeforeStep((dt) => this.step(dt)));
    }

    get layout(): readonly ObstacleSpec[] {
        return this._layout;
    }

    /** Seconds since the lane was set: moving obstacles go by it. */
    get clock(): number {
        return this._clock;
    }

    get entities(): SceneEntity[] {
        return this._obstacles.map((o) => o.parent);
    }

    sink(): void {
        this._target = 0;
    }

    rise(): void {
        this._target = 1;
    }

    /** Changes what stands on the lane. It comes in sunk: `rise()` brings it up. */
    async build(layout: readonly ObstacleSpec[]): Promise<void> {
        this._layout = layout;
        for (const obstacle of this._obstacles) this.scene.removeTree(obstacle.parent);
        this._obstacles = [];
        this._clock = 0;
        this._raised = this._target = 0;
        const built = await Promise.all(layout.map((spec) => this.make(spec)));
        // Another lane was asked for while this one loaded, or the game stopped.
        if (this._layout !== layout || !this.scene?.isRunning) {
            for (const obstacle of built) this.scene.removeTree(obstacle.parent);
            return;
        }
        this._obstacles = built;
    }

    override update(dt: number): void {
        if (this._raised === this._target) return;
        this._raised = Smooth.towards(this._raised, this._target, dt / this.riseTime.value);
        for (const obstacle of this._obstacles) obstacle.raised = Smooth.step(0, 1, this._raised);
    }

    private async make(spec: ObstacleSpec): Promise<Obstacle> {
        const root = await Prefabs.spawn(this.scene, this.prefabOf(spec.kind), { position: [0, -1, 5] });
        const obstacle = root.behaviours.find((b): b is Obstacle => b instanceof Obstacle)!;
        obstacle.setUp(spec);
        return obstacle;
    }

    private prefabOf(kind: ObstacleKind): string {
        return {
            post: this.postPrefab, bumper: this.bumperPrefab, slider: this.sliderPrefab,
            spinner: this.spinnerPrefab, wind: this.windPrefab,
        }[kind];
    }

    private step(dt: number): void {
        this._clock += dt;
        for (const obstacle of this._obstacles) {
            obstacle.moveTo(this._clock);
            obstacle.act(this._ball, dt);
        }
    }
}
