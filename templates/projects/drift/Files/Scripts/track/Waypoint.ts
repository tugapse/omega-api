import { ClassMetadata, ClassType, min, ScriptBehaviour, tooltip } from "omega-game-engine";

/** A point the road goes through. Move it in the editor and the road follows. */
export class Waypoint extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Waypoint", type: ClassType.EntityBehaviour, path: "Drift/Track",
        description: "The road goes through this entity, in the order of the numbers.",
    };

    @tooltip("The road goes through the waypoints in the order of these numbers.")
    @min(1)
    order = 1;

}
