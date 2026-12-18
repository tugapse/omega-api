import { ClassMetadata, ClassType, RigidBodyBehaviour } from "omega-game-engine";
import { Quats } from "../../core/Vec";
import { BALL } from "../../rules/throwing";
import { Ball } from "../Ball";
import { Obstacle } from "./Obstacle";

/** A stretch of lane that pushes the ball sideways, the way its arrows point. */
export class Wind extends Obstacle {
    static override metadata: ClassMetadata = {
        name: "Wind", type: ClassType.EntityBehaviour, path: "Bowling/Obstacles",
        description: "A stretch of lane that pushes the ball to one side.",
    };

    /** The length of the arrows' model, stretched to the length of the zone. Metres. */
    modelLength = 2;

    constructor() {
        super("Wind");
    }

    override moveTo(): void {
        if (this._spec?.kind !== "wind") return;
        const { z0, z1, accel } = this._spec;
        this.transform.setLocalPosition(0, this.height + 0.003, (z0 + z1) / 2);
        this.transform.setLocalScale(1, 1, (z0 - z1) / this.modelLength);
        this.transform.setLocalRotationQuat(Quats.around([0, 1, 0], accel < 0 ? Math.PI : 0));
    }

    override act(ball: Ball, dt: number): void {
        if (this._spec?.kind !== "wind" || this.height < 0) return;
        const [, y, z] = ball.position;
        if (y > BALL.radius + 0.01 || z > this._spec.z0 || z < this._spec.z1) return;
        const mass = ball.parent.getBehaviour(RigidBodyBehaviour)!.mass;
        ball.push([mass * this._spec.accel * dt, 0, 0]);
    }
}
