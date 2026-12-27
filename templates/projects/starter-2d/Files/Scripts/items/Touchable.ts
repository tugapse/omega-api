import { header, ScriptBehaviour, tooltip, unit } from "omega-game-engine";
import { Level } from "../level/Level";
import { PlayerController } from "../player/PlayerController";

/**
 * Something that does its part when the player touches it: a coin, a spring,
 * the flag. To make a new one, extend this class and write `onTouch`.
 */
export abstract class Touchable extends ScriptBehaviour {
    @header("Touch")
    @tooltip("How wide the part that the player touches is.")
    @unit("m")
    width = 0.8;

    @tooltip("How high the part that the player touches is.")
    @unit("m")
    height = 0.8;

    /** Called in every frame in which the player touches it. */
    protected abstract onTouch(player: PlayerController): void;

    override update(_dt: number): void {
        if (!this.need(Level).playing) return;
        const player = this.need(PlayerController), [x, y] = this.transform.worldPosition, at = player.transform.worldPosition;
        const isNear = Math.abs(at[0] - x) < this.width / 2 + player.halfWidth && Math.abs(at[1] - y) < this.height / 2 + player.feet;
        if (isNear) this.onTouch(player);
    }
}
