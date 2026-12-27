import { ClassMetadata, ClassType, tooltip } from "omega-game-engine";
import { Level } from "../level/Level";
import { Touchable } from "./Touchable";

/** A coin. The big ones are counted apart: each level hides three. */
export class Coin extends Touchable {
    static metadata: ClassMetadata = {
        name: "Coin", type: ClassType.EntityBehaviour, path: "Starter/Items",
        description: "A coin that the player picks up.",
    };

    @tooltip("One of the three big coins of the level.")
    big = false;

    protected onTouch(): void {
        const level = this.need(Level);
        if (this.big) level.addBigCoin(this.parent);
        else level.addCoin(this.parent);
        this.parent.active = false;
    }
}
