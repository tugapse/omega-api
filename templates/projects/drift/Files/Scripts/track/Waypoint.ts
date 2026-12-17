import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";

/** A point the road goes through. Move it in the editor and the road follows. */
export class Waypoint extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Waypoint", type: ClassType.EntityBehaviour, path: "Drift/Track",
        description: "The road goes through this entity, in the order of the numbers.",
    };

    order = new NumberRange(1, 1, 60, 1);

    constructor() {
        super("Waypoint");
    }
}
