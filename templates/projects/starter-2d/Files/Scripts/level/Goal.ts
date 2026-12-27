import { ClassMetadata, ClassType } from "omega-game-engine";
import { Touchable } from "../items/Touchable";
import { Level } from "./Level";

/** The flag at the end of the level. */
export class Goal extends Touchable {
    static metadata: ClassMetadata = {
        name: "Goal", type: ClassType.EntityBehaviour, path: "Starter/Level",
        description: "The flag that ends the level.",
    };

    protected onTouch(): void {
        this.need(Level).win(this.parent);
    }
}
