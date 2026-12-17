import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { RaceTrack } from "./RaceTrack";

/** Keeps the line and its gantry at the start of the road, as wide as it is. */
export class StartLine extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "StartLine", type: ClassType.EntityBehaviour, path: "Drift/Track",
        description: "Stays across the start of the track.",
    };

    /** The width of the model. Metres. */
    modelWidth = new NumberRange(18, 1, 60, 0.1);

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
        this.transform.setLocalScale(1, 1, (kerbEdge * 2) / this.modelWidth.value);
    }
}
