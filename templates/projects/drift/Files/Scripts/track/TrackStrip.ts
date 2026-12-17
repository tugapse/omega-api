import { ClassMetadata, ClassType, JsonSerializedData, MeshData, MeshRendererBehaviour } from "omega-game-engine";
import { Track } from "../rules/trackLine";
import { RaceTrack } from "./RaceTrack";
import { StripMesh } from "./strips";

type Part = "road" | "kerbs" | "walls";

const UP = (): [number, number, number] => [0, 1, 0];
const WALL_HEIGHT = 0.9, WALL_DEPTH = 0.8;

/** What each part is made of. The heights keep them from fighting over the same pixels. */
const PARTS: Record<Part, (mesh: StripMesh, track: Track) => StripMesh> = {
    road: (mesh, { half }) => mesh.add([half, 0.02], [-half, 0.02], UP, half * 2),
    kerbs: (mesh, { half, kerbEdge }) => mesh.add([kerbEdge, 0.05], [half, 0.05], UP, 2).add([-half, 0.05], [-kerbEdge, 0.05], UP, 2),
    walls: (mesh, { wall }) => {
        const far = wall + WALL_DEPTH;
        return mesh
            .add([wall, WALL_HEIGHT], [wall, 0], (at) => [-at.nx, 0, at.ny], 4, true)
            .add([far, WALL_HEIGHT], [wall, WALL_HEIGHT], UP, 4, true)
            .add([-wall, 0], [-wall, WALL_HEIGHT], (at) => [at.nx, 0, -at.ny], 4, true)
            .add([-wall, WALL_HEIGHT], [-far, WALL_HEIGHT], UP, 4, true);
    },
};

/** Draws a part of the track, made again every time the road changes. Its mesh is never saved with the scene. */
export class TrackStrip extends MeshRendererBehaviour {
    static metadata: ClassMetadata = {
        name: "TrackStrip", type: ClassType.RenderBehaviour, path: "Drift/Track",
        description: "Draws the road, the kerbs or the walls of the track.",
    };

    /** road, kerbs or walls. */
    part: string = "road";

    private _built = "";

    override get serializesMesh(): boolean {
        return false;
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        const track = RaceTrack.of(this.parent.scene);
        const wanted = `${this.part} ${track?.version}`;
        if (!track?.version || !this.shader || wanted === this._built) return;
        this._built = wanted;
        this.show(PARTS[this.part as Part]?.(new StripMesh(track.line), track.line).build());
    }

    private show(mesh: MeshData | undefined): void {
        if (!mesh) return;
        this.mesh.meshData = mesh;
        this.shader!.initBuffers(this._gl, mesh);
    }

    override toJsonObject(): JsonSerializedData {
        return { ...super.toJsonObject(), part: this.part };
    }

    override fromJson(json: JsonSerializedData): void {
        super.fromJson(json);
        this.part = json["part"] ?? this.part;
    }
}
