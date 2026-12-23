import { ClassMetadata, ClassType, INSTANCE_FLOATS, InstancedMeshRendererBehaviour, Instancing } from "omega-game-engine";
import { SeeThrough } from "./SeeThrough";

/** Pieces of mark kept: the oldest is laid again. */
const PIECES = 1400;
/** Metres over the road. */
const HEIGHT = 0.03;

/** The marks that sliding tyres leave. The model is a flat piece of mark, as long as `LENGTH` along x. */
export class SkidMarks extends InstancedMeshRendererBehaviour {
    static metadata: ClassMetadata = {
        name: "SkidMarks", type: ClassType.RenderBehaviour, path: "Drift/Effects",
        description: "Draws the marks of the sliding tyres.",
    };

    /** The length of the model: a wheel leaves a piece each time it goes this far. Metres. */
    static readonly LENGTH = 0.45;

    private _data = new Float32Array(PIECES * INSTANCE_FLOATS);
    private _next = 0;
    private _changed = false;

    /** Lays a mark on the plane of the track, between two places of a wheel. */
    lay(from: { x: number; y: number }, to: { x: number; y: number }): void {
        const dx = to.x - from.x, dy = to.y - from.y, turn = -Math.atan2(dy, dx);
        // A copy that is longer would be wider too: a long way takes more of them.
        const pieces = Math.max(1, Math.round(Math.hypot(dx, dy) / SkidMarks.LENGTH));
        for (let i = 0; i < pieces; i++, this._next++) {
            const share = (i + 0.5) / pieces;
            Instancing.pack(this._data, this._next % PIECES, from.x + dx * share, HEIGHT, -(from.y + dy * share), turn);
        }
        this._changed = true;
    }

    override initialize(): boolean {
        SeeThrough.apply(this);
        return super.initialize();
    }

    clear(): void {
        this._next = 0;
        this._changed = true;
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        if (!this._changed) return;
        this._changed = false;
        this.setInstances(this._data, Math.min(this._next, PIECES));
    }
}
