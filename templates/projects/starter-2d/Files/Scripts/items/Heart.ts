import { ClassMetadata, ClassType } from "omega-game-engine";
import { Level } from "../level/Level";
import { Touchable } from "./Touchable";

/** Gives a heart back. With all of them it stays, for later. */
export class Heart extends Touchable {
    static metadata: ClassMetadata = {
        name: "Heart", type: ClassType.EntityBehaviour, path: "Starter/Items",
        description: "Gives a heart back to the player.",
    };

    protected onTouch(): void {
        const level = this.need(Level);
        if (level.hearts >= level.maxHearts) return;
        level.addHeart(this.parent);
        this.parent.active = false;
    }
}
