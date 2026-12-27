import { ClassMetadata, ClassType, range, ScriptBehaviour, SpriteRendererBehaviour, tooltip, unit } from "omega-game-engine";
import { PlayerController } from "../player/PlayerController";
import { Level } from "./Level";

/** How long it hops when it is hit, in seconds. */
const HOP_TIME = 0.16;

/** Gives coins, or a heart, when the player hits it from below. Its sprite's frame 0 is full, 1 empty. */
export class BonusBlock extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "BonusBlock", type: ClassType.EntityBehaviour, path: "Starter/Level",
        description: "Gives coins or a heart when it is hit from below.",
    };

    @tooltip("One for each hit.")
    @range(1, 10, 1)
    coins = 1;

    @tooltip("Gives a heart in place of the coins.")
    heart = false;

    @tooltip("How far it hops when it is hit.")
    @unit("m")
    hop = 0.25;

    private _left = 1;
    private _hopping = 0;
    private _restY = 0;

    protected override onStart(): void {
        this._left = this.heart ? 1 : this.coins;
        this._restY = this.transform.localPosition[1];
    }

    protected override onReady(): void {
        this.own(this.need(PlayerController).onBump.on((entity) => {
            if (entity === this.parent) this.hit();
        }));
    }

    private hit(): void {
        const level = this.need(Level);
        if (this._left <= 0) return level.report("bump", this.parent);
        this._left--;
        this._hopping = HOP_TIME;
        if (this.heart) level.addHeart(this.parent);
        else level.addCoin(this.parent);
        level.report("block", this.parent);
        if (this._left === 0) this.parent.getBehaviour(SpriteRendererBehaviour)!.frame = 1;
    }

    override update(dt: number): void {
        if (this._hopping <= 0) return;
        this._hopping = Math.max(0, this._hopping - dt);
        const [x, , z] = this.transform.localPosition;
        this.transform.setLocalPosition(x, this._restY + Math.sin((this._hopping / HOP_TIME) * Math.PI) * this.hop, z);
    }
}
