import { ClassMetadata, ClassType, range, tooltip, unit } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { RaceTrack } from "./RaceTrack";

/** Keeps the line and its gantry at the start of the road, as wide as it is. */
export class StartLine extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "StartLine", type: ClassType.EntityBehaviour, path: "Drift/Track",
        description: "Stays across the start of the track.",
    };

    @tooltip("The width of the model: it is stretched to the width of the road.")
    @unit("m") @range(1, 60, 0.1)
    modelWidth = 18;

    private _version = 0;

    constructor() {
        super("StartLine");
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        const track = RaceTrack.of(this.scene);
        if (!track?.version || track.version === this._version) return;
        this._version = track.version;
        const { samples: [at], kerbEdge } = track.line;
        this.transform.setLocalPosition(at.x, 0, -at.y);
        this.transform.setLocalRotation(0, (Math.atan2(at.ty, at.tx) * 180) / Math.PI, 0);
        this.transform.setLocalScale(1, 1, (kerbEdge * 2) / this.modelWidth);
    }
}
