import { ClassMetadata, ClassType, NumberRange, Scene } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { makeTrack, Track } from "../rules/trackLine";
import { Waypoint } from "./Waypoint";

/** The track: a closed road through the waypoints of the scene, with kerbs, a strip of open ground and walls. */
export class RaceTrack extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceTrack", type: ClassType.EntityBehaviour, path: "Drift/Track",
        description: "The road through the waypoints, and the ground beside it.",
    };

    /** Metres. */
    width = new NumberRange(14, 8, 30, 0.5);
    kerb = new NumberRange(1.2, 0.2, 4, 0.1);
    /** From the kerb to the wall. */
    runoff = new NumberRange(6, 1, 30, 0.5);
    /** How the ground past the kerbs holds the tyres (the road is 1), and how much it slows the car. */
    offGrip = new NumberRange(0.6, 0.1, 1, 0.05);
    offDrag = new NumberRange(260, 0, 1000, 10);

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
        const drawn = JSON.stringify([points, this.width.value, this.kerb.value, this.runoff.value]);
        if (drawn === this._drawn) return;
        this._drawn = drawn;
        this._line = this.make(points);
        this._version++;
    }

    private points(): [number, number][] {
        return this.findAll(Waypoint).sort((a, b) => a.order.value - b.order.value).map(({ transform }) => {
            const [x, , z] = transform.worldPosition;
            return [x, -z];
        });
    }

    private make(points: [number, number][]): Track {
        return makeTrack({
            points, width: this.width.value, kerb: this.kerb.value, runoff: this.runoff.value,
            off: { grip: this.offGrip.value, drag: this.offDrag.value },
        });
    }
}
