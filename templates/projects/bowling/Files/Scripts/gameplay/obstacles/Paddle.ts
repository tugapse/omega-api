import { ClassMetadata, ClassType } from "omega-game-engine";
import { Quats } from "../../core/Vec";
import { Obstacle } from "./Obstacle";

/** A paddle that turns on its post. */
export class Paddle extends Obstacle {
    static override metadata: ClassMetadata = {
        name: "Paddle", type: ClassType.EntityBehaviour, path: "Bowling/Obstacles",
        description: "A paddle that turns in the middle of the lane.",
    };

    constructor() {
        super("Paddle");
    }

    override moveTo(clock: number): void {
        if (this._spec?.kind !== "spinner") return;
        super.moveTo(clock);
        this.transform.setLocalRotationQuat(Quats.around([0, 1, 0], this._spec.speed * clock));
    }
}
