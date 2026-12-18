import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Quats } from "../core/Vec";
import { BALL } from "../rules/throwing";

/** The glowing arrows in front of the ball: where a straight throw goes. */
export class AimGuide extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "AimGuide", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Shows where the throw is aimed.",
    };

    /** Just over the lane. Metres. */
    height = 0.012;

    constructor() {
        super("AimGuide");
    }

    protected override onStart(): void {
        this.hide();
    }

    /** Points from the ball's spot, `angle` radians to the right. */
    point(x: number, angle: number): void {
        this.transform.setLocalPosition(x, this.height, BALL.startZ);
        this.transform.setLocalRotationQuat(Quats.around([0, 1, 0], -angle));
        this.setShown(true);
    }

    hide(): void {
        this.setShown(false);
    }
}
