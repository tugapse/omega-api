import { Camera, ClassMetadata, ClassType, PostProcessVolume, ScriptBehaviour, tooltip } from "omega-game-engine";

/** Keeps an entity sharp: the depth of field of this volume follows it. */
export class FocusOn extends ScriptBehaviour {

    static metadata: ClassMetadata = {
        name: "FocusOn",
        type: ClassType.EntityBehaviour,
        path: "Scripts",
        description: "The depth of field of this volume follows an entity.",
    };

    @tooltip("The name of the entity to keep sharp")
    target = "Bit";

    override update(elapsed: number): void {
        super.update(elapsed);
        const volume = this.parent.getBehaviour(PostProcessVolume);
        const entity = this.scene?.getEntitieByName(this.target);
        const camera = Camera.mainCamera;
        if (!volume || !entity || !camera) return;

        const [x, y, z] = entity.transform.worldPosition;
        const [cameraX, cameraY, cameraZ] = camera.transform.worldPosition;
        volume.depthOfField.distance = Math.hypot(x - cameraX, y - cameraY, z - cameraZ);
    }
}
