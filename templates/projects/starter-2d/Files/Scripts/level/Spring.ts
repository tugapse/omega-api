import { ClassMetadata, ClassType, header, range, SpriteRendererBehaviour, unit } from "omega-game-engine";
import { Touchable } from "../items/Touchable";
import { PlayerController } from "../player/PlayerController";
import { Level } from "./Level";

/** Throws up the player who lands on it. Its sprite's frame 0 is pressed, 1 is open. */
export class Spring extends Touchable {
    static metadata: ClassMetadata = {
        name: "Spring", type: ClassType.EntityBehaviour, path: "Starter/Level",
        description: "Throws the player up in the air.",
    };

    @header("Spring")
    @range(5, 40)
    @unit("m/s")
    speed = 26;

    /** How long it stays open. */
    private _open = 0;

    protected onTouch(player: PlayerController): void {
        if (this._open > 0 || player.climbing) return;
        this._open = 0.25;
        player.launch(this.speed);
        this.need(Level).report("spring", this.parent);
    }

    override update(dt: number): void {
        super.update(dt);
        this._open = Math.max(0, this._open - dt);
        this.parent.getBehaviour(SpriteRendererBehaviour)!.frame = this._open > 0 ? 1 : 0;
    }
}
