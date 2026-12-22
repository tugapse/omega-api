import { ClassMetadata, ClassType, EntityBehaviour, JsonSerializedData } from "omega-game-engine";

/** Keeps the camera on an entity found by name, catching up smoothly; its depth stays. */
export class CameraFollow extends EntityBehaviour {
    static metadata: ClassMetadata = {
        name: "CameraFollow", type: ClassType.EntityBehaviour, path: "Starter",
        description: "Follows an entity, found by name, across the XY plane.",
    };

    /** The name of the entity to follow. */
    target = "Player";
    /** How quickly it catches up: higher is tighter. */
    smoothing = 5;
    /** Looks this far above the target, in units. */
    lookAbove = 1.5;
    /** It never shows below this height (the bottom of the level). */
    lowest = 0.5;

    constructor() {
        super();
        this._className = "CameraFollow";
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        const scene = this.parent?.scene;
        if (!scene?.isRunning) return;
        const target = scene.objects.find((e) => e.name === this.target);
        if (!target) return;
        const from = this.parent.transform.worldPosition, to = target.transform.worldPosition;
        const k = 1 - Math.exp(-this.smoothing * elapsed);
        const x = from[0] + (to[0] - from[0]) * k;
        const y = Math.max(this.lowest, from[1] + (to[1] + this.lookAbove - from[1]) * k);
        this.parent.transform.setWorldPosition(x, y, from[2]);
    }

    // Public fields are saved with the scene; fields that start with "_" are not.
    override toJsonObject(): JsonSerializedData {
        for (const key of Object.keys(this)) {
            if (key.startsWith("_") && !this._serializationIgnoreKeys.includes(key)) this._serializationIgnoreKeys.push(key);
        }
        return { ...super.toJsonObject(), ...this.serializeAutomatically() };
    }

    override fromJson(json: JsonSerializedData): void {
        super.fromJson(json);
        this.deserializeAutomatically(json);
    }
}
