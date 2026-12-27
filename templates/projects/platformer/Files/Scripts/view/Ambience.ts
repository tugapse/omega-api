import { Camera, ClassMetadata, ClassType, ScriptBehaviour, tooltip } from "omega-game-engine";

/** What floats in the air of a world. Its particles are born around the camera, so that a long level needs no more than a short one. */
export class Ambience extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Ambience", type: ClassType.EntityBehaviour, path: "Platformer/View",
        description: "Keeps the particles of this entity around what the camera sees.",
    };

    @tooltip("Where it stays from the camera: across, up, and in depth in the level.")
    offset: [number, number, number] = [0, 0, -2];

    override update(_dt: number): void {
        const camera = Camera.mainCamera;
        if (!camera) return;
        const [x, y] = camera.transform.worldPosition, [across, up, depth] = this.offset;
        this.transform.setWorldPosition(x + across, y + up, depth);
    }
}
