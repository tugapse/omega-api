import { ClassMetadata, ClassType } from "omega-game-engine";
import { Touchable } from "../items/Touchable";
import { PlayerLife } from "../player/PlayerLife";

/** Hurts the player who touches it. */
export class Spikes extends Touchable {
    static metadata: ClassMetadata = {
        name: "Spikes", type: ClassType.EntityBehaviour, path: "Starter/Level",
        description: "Hurts the player who touches it.",
    };

    protected onTouch(): void {
        this.need(PlayerLife).hurt(this.transform.worldPosition[0]);
    }
}
