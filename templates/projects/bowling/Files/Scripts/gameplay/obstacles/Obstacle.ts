import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../../core/GameBehaviour";
import { ObstacleSpec } from "../../rules/obstacleLanes";
import { Ball } from "../Ball";

/** How far below the lane an obstacle waits. Metres. */
const SINK = 0.5;

/** Something that stands on the lane: this one just stands there. The ones that move build on it. */
export class Obstacle extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Obstacle", type: ClassType.EntityBehaviour, path: "Bowling/Obstacles",
        description: "A post or bumper that stands on the lane.",
    };

    protected _spec: ObstacleSpec | null = null;
    private _raised = 0;

    constructor(className = "Obstacle") {
        super(className);
    }

    /** Takes its place, from what the lane's level says. */
    setUp(spec: ObstacleSpec): void {
        this._spec = spec;
        this.moveTo(0);
    }

    /** 0 under the lane, 1 standing on it. */
    set raised(raised: number) {
        this._raised = raised;
        this.moveTo(0);
    }

    protected get height(): number {
        return (this._raised - 1) * SINK;
    }

    /** Where it is, `clock` seconds after the lane was set. */
    moveTo(_clock: number): void {
        const spec = this._spec;
        if (spec && "x" in spec) this.transform.setLocalPosition(spec.x, this.height, spec.z);
    }

    /** One physics step with the ball on the lane. */
    act(_ball: Ball, _dt: number): void { }
}
