import { ClassMetadata, ClassType, header, range, ScriptBehaviour, tooltip, unit } from "omega-game-engine";
import { Track } from "../rules/Track";
import { Waypoint } from "./Waypoint";

/**
 * What the race knows about the track: where the road goes, how wide it is and
 * where its walls stand. It draws nothing: the road, the kerbs and the walls
 * are the models of the scene, under "Pieces". Keep these numbers and the
 * waypoints as the models are.
 */
export class RaceTrack extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceTrack", type: ClassType.EntityBehaviour, path: "Drift/Track",
        description: "Where the road goes, for the cars: the waypoints, its width and its walls.",
    };

    @header("Road")
    @unit("m") @range(8, 30, 0.5)
    width = 14;

    @unit("m") @range(0.2, 4, 0.1)
    kerb = 1.2;

    @tooltip("The open ground from the kerb to the wall.")
    @unit("m") @range(1, 30, 0.5)
    runoff = 6;

    @header("Off the road")
    @tooltip("How the ground past the kerbs holds the tyres: the road is 1.")
    @range(0.1, 1, 0.05)
    offGrip = 0.6;

    @tooltip("How much the ground past the kerbs slows the car.")
    @unit("N·s/m") @range(0, 1000, 10)
    offDrag = 260;

    /** The middle of the road, in the order it is driven. */
    get line(): Track {
        return this.make(this.points());
    }

    /** The road driven the other way round, from the same start. */
    get reversedLine(): Track {
        const [first, ...rest] = this.points();
        return this.make([first, ...rest.reverse()]);
    }

    private points(): [number, number][] {
        return this.findAll(Waypoint).sort((a, b) => a.order - b.order).map(({ transform }) => {
            const [x, , z] = transform.worldPosition;
            return [x, -z];
        });
    }

    private make(points: [number, number][]): Track {
        return new Track({
            points, width: this.width, kerb: this.kerb, runoff: this.runoff,
            off: { grip: this.offGrip, drag: this.offDrag },
        });
    }
}
