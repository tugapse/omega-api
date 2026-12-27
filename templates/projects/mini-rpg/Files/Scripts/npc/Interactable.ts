import { range, ScriptBehaviour, tooltip } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { World } from "../world/World";
import { Depth } from "../view/Depth";

/**
 * Something the hero uses when standing close: a person to talk to,
 * a gate, a chest. It blocks the cell it stands on while `blocks` is true.
 */
export abstract class Interactable extends ScriptBehaviour {
    @tooltip("How close the hero must be, in tiles.")
    @range(0.5, 4)
    reach = 1.3;

    private _blocking = false;

    /** What the interface offers ("Talk to the Elder"), or "" when there is nothing to do. */
    abstract prompt(game: RpgGame): string;
    /** The hero used it. */
    abstract interact(game: RpgGame, heroX: number, heroY: number): void;

    /** Whether it stands in the way. */
    protected get blocks(): boolean {
        return true;
    }

    get x(): number { return this.parent.transform.worldPosition[0]; }
    get y(): number { return this.parent.transform.worldPosition[1]; }

    protected override onStart(): void {
        Depth.place(this.parent);
        this.updateBlocking();
    }

    protected override onStop(): void {
        if (this._blocking) this.find(World)?.block(this.x, this.y, false);
        this._blocking = false;
    }

    /** Call it when `blocks` may have changed. */
    protected updateBlocking(): void {
        if (this.blocks === this._blocking) return;
        this._blocking = this.blocks;
        this.need(World).block(this.x, this.y, this._blocking);
    }
}
