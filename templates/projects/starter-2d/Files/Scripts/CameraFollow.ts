import { ClassMetadata, ClassType, ScriptBehaviour, Smooth } from "omega-game-engine";

/** Keeps the camera on an entity found by name, catching up smoothly; its depth stays. */
export class CameraFollow extends ScriptBehaviour {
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

    override update(elapsed: number): void {
        const target = this.scene.objects.find((e) => e.name === this.target);
        if (!target) return;
        const from = this.parent.transform.worldPosition, to = target.transform.worldPosition;
        const k = Smooth.follow(this.smoothing, elapsed);
        const x = from[0] + (to[0] - from[0]) * k;
        const y = Math.max(this.lowest, from[1] + (to[1] + this.lookAbove - from[1]) * k);
        this.parent.transform.setWorldPosition(x, y, from[2]);
    }
}
