import { ClassMetadata, ClassType, SpriteRendererBehaviour } from "omega-game-engine";
import { Touchable } from "../items/Touchable";
import { PlayerController } from "../player/PlayerController";
import { PlayerLife } from "../player/PlayerLife";
import { Level } from "./Level";

/** The player comes back here after a fall. Its sprite's frame 0 is before, 1 after. */
export class Checkpoint extends Touchable {
    static metadata: ClassMetadata = {
        name: "Checkpoint", type: ClassType.EntityBehaviour, path: "Starter/Level",
        description: "The player comes back here after a fall.",
    };

    private _reached = false;

    protected onTouch(player: PlayerController): void {
        if (this._reached) return;
        this._reached = true;
        this.parent.getBehaviour(SpriteRendererBehaviour)!.frame = 1;
        this.need(PlayerLife).comeBackTo(this.transform.worldPosition[0], player.transform.worldPosition[1]);
        this.need(Level).report("checkpoint", this.parent);
    }
}
