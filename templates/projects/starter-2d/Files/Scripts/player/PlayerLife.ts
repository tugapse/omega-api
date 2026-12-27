import { ClassMetadata, ClassType, range, ScriptBehaviour, tooltip, unit } from "omega-game-engine";
import { Level } from "../level/Level";
import { PlayerController } from "./PlayerController";

/** What hurts the player, and where they come back to after a fall. The hearts are the Level's. */
export class PlayerLife extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PlayerLife", type: ClassType.EntityBehaviour, path: "Starter/Player",
        description: "Loses a heart when hurt, and comes back to the checkpoint after a fall.",
    };

    @tooltip("After losing a heart nothing hurts for this long. The player blinks.")
    @range(0, 5)
    @unit("s")
    safeTime = 1.4;

    @tooltip("Falling below this height loses a heart.")
    @unit("m")
    fallLimit = -9;

    private _home: [number, number] = [0, 0];
    private _safe = 0;

    protected override onStart(): void {
        const [x, y] = this.transform.worldPosition;
        this._home = [x, y];
    }

    /** From now on, a fall ends at (x, y). */
    comeBackTo(x: number, y: number): void {
        this._home = [x, y];
    }

    /** Something at `fromX` touched the player: it loses a heart and is thrown back. */
    hurt(fromX: number): void {
        const level = this.need(Level);
        if (this._safe > 0 || !level.playing) return;
        this._safe = this.safeTime;
        this.need(PlayerController).launch(10, this.transform.worldPosition[0] < fromX ? -7 : 7);
        level.loseHeart(this.parent);
    }

    override update(dt: number): void {
        const level = this.need(Level);
        if (level.stage === "pause") return;
        this._safe = Math.max(0, this._safe - dt);
        this.parent.show = Math.floor(this._safe / 0.08) % 2 === 0;
        if (level.playing && this.transform.worldPosition[1] < this.fallLimit) this.fallOut(level);
    }

    private fallOut(level: Level): void {
        level.loseHeart(this.parent);
        if (!level.playing) return;
        this._safe = this.safeTime;
        this.need(PlayerController).placeAt(...this._home);
    }
}
