import { ClassMetadata, ClassType, header, range, Scene, tooltip, unit } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Track } from "../rules/Track";
import { Waypoint } from "./Waypoint";

/** The track: a closed road through the waypoints of the scene, with kerbs, a strip of open ground and walls. */
export class RaceTrack extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceTrack", type: ClassType.EntityBehaviour, path: "Drift/Track",
        description: "The road through the waypoints, and the ground beside it.",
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

    private _line: Track | null = null;
    private _drawn = "";
    private _version = 0;

    constructor() {
        super("RaceTrack");
    }

    /** The track of a scene. */
    static of(scene: Scene): RaceTrack | undefined {
        for (const entity of scene.objects) {
            const track = entity.getBehaviour(RaceTrack);
            if (track) return track;
        }
        return undefined;
    }

    /** Changes every time the road does. */
    get version(): number {
        return this._version;
    }

    /** The road, in its order. */
    get line(): Track {
        this.refresh();
        return this._line!;
    }

    /** The road driven the other way round, from the same start. */
    get reversedLine(): Track {
        const [first, ...rest] = this.points();
        return this.make([first, ...rest.reverse()]);
    }

    /** Follows the waypoints while the scene is edited. */
    override update(elapsed: number): void {
        this.refresh();
        super.update(elapsed);
    }

    private refresh(): void {
        if (!this.parent?.scene || (this._line && this.scene.isRunning)) return;
        const points = this.points();
        if (points.length < 3) return;
        const drawn = JSON.stringify([points, this.width, this.kerb, this.runoff]);
        if (drawn === this._drawn) return;
        this._drawn = drawn;
        this._line = this.make(points);
        this._version++;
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
