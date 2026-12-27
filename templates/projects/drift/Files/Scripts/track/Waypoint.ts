import { ClassMetadata, ClassType, min, ScriptBehaviour, tooltip } from "omega-game-engine";

/** A point in the middle of the road. The computer drives through them, and the walls stand beside them. */
export class Waypoint extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Waypoint", type: ClassType.EntityBehaviour, path: "Drift/Track",
        description: "The cars drive through this point, in the order of the numbers.",
    };

    @tooltip("The road goes through the waypoints in the order of these numbers.")
    @min(1)
    order = 1;

}
