import { ClassMetadata, ClassType, range, ScriptBehaviour, tooltip, unit } from "omega-game-engine";
import { distance, Ground, Spot } from "../rules/surfaces";

/** Shows on the course where the ball should stop. */
export class LandingMarker extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LandingMarker", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Marks where the shot should end.",
    };

    @tooltip("Its size grows with the distance, to be seen from the ball: how many metres away for each metre of size.")
    @unit("m") @range(10, 200, 5)
    metresPerSize = 60;

    @tooltip("Its size when putting.")
    @unit("m") @range(0.05, 1, 0.01)
    puttSize = 0.15;

    private _spot: Spot = { x: 0, z: 0 };

    get spot(): Spot {
        return this._spot;
    }

    point(ground: Ground, ball: Spot, spot: Spot, putting: boolean): void {
        this._spot = spot;
        this.transform.setLocalPosition(spot.x, ground.height(spot.x, spot.z), spot.z);
        const size = putting ? this.puttSize : Math.max(0.6, distance(spot, ball) / this.metresPerSize);
        this.transform.setLocalScale(size, 1, size);
    }

    set visible(visible: boolean) {
        this.parent.setShown(visible);
    }
}
