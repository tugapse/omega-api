import { Camera, ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Hero } from "../hero/Hero";
import { World } from "../world/World";
import { CameraBounds } from "../rules/CameraBounds";

/**
 * The camera above the map: it goes on an orthographic camera, eases after
 * the hero and never shows what is past the map's edge.
 */
export class TopDownCamera extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "TopDownCamera", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "Follows the hero from above, inside the map.",
    };

    /** How fast it catches up: higher is tighter. */
    follow = 6;

    constructor() {
        super("TopDownCamera");
    }

    protected override onReady(): void {
        this.aim(1);
    }

    protected override onUpdate(dt: number): void {
        this.aim(1 - Math.exp(-this.follow * dt));
    }

    private aim(share: number): void {
        const hero = this.find(Hero), world = this.find(World);
        if (!hero || !(this.parent instanceof Camera)) return;
        const camera = this.parent, p = camera.transform.worldPosition;
        const halfHeight = camera.orthoSize, halfWidth = halfHeight * (camera.aspectRatio || 16 / 9);
        let [x, y] = [hero.x, hero.y];
        if (world) [x, y] = CameraBounds.clamp(x, y, halfWidth, halfHeight, world.origin, [world.width, world.height]);
        camera.transform.setWorldPosition(p[0] + (x - p[0]) * share, p[1] + (y - p[1]) * share, p[2]);
    }
}
