import { Camera, ClassMetadata, ClassType, range, ScriptBehaviour, tooltip } from "omega-game-engine";

/** Moves with the camera, a little slower: what is far away seems to pass more slowly. */
export class Parallax extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Parallax", type: ClassType.EntityBehaviour, path: "Starter/View",
        description: "Makes this part of the background seem far away.",
    };

    @tooltip("0 stays with the level. 1 stays with the camera, as the sky does.")
    @range(0, 1)
    distance = 0.5;

    private _start: [number, number, number] = [0, 0, 0];

    protected override onStart(): void {
        const [x, y, z] = this.transform.worldPosition;
        this._start = [x, y, z];
    }

    override update(): void {
        const [x, y, z] = this._start, camera = Camera.mainCamera?.transform.worldPosition;
        if (camera) this.transform.setWorldPosition(x + camera[0] * this.distance, y, z);
    }
}
