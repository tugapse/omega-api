import { ClassMetadata, ClassType, min, tooltip, unit } from "omega-game-engine";
import { Actor } from "./Actor";

/**
 * A solid piece of the level: ground or stone. The entity is at its lower left
 * corner, on whole metres. The prefabs "Ground 1" to "Ground 16" and "Block 1"
 * to "Block 16" are as long as their number: put them side by side for more.
 */
export class Block extends Actor {
    static metadata: ClassMetadata = {
        name: "Block", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "A solid piece, as long and as high as its model. Keep it on whole metres.",
    };

    override readonly _order = 1;

    @tooltip("What is solid. The model of the piece has this size.")
    @unit("m") @min(1)
    width = 1;

    @unit("m") @min(1)
    height = 1;

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this.level._grid.fill(Math.round(this._home.x), Math.round(this._home.y), this.width, this.height, "solid");
    }

    override get span(): { left: number; right: number } {
        return { left: this._home.x, right: this._home.x + this.width };
    }
}
