import { ClassMetadata, ClassType, range, ScriptBehaviour, SpriteRendererBehaviour, tooltip } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { ItemKind } from "../rules/Inventory";
import { Depth } from "../view/Depth";

const KINDS: ItemKind[] = ["coin", "mushroom", "heart", "key"];

/**
 * Something lying on the ground that the hero takes by walking over it. A
 * pickup that starts `dropped` stays hidden until something drops it (a
 * slime, when it is beaten). A sprite with several frames spins through them.
 */
export class Pickup extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Pickup", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "A coin, mushroom, heart or key that the hero takes by walking over it.",
    };

    @tooltip("coin, mushroom, heart or key.")
    kind: string = "coin";

    @range(1, 20, 1)
    amount = 1;

    @tooltip("Hidden until something drops it.")
    dropped = false;

    private _taken = false;
    private _waiting = false;
    private _time = 0;
    private _baseY = 0;

    /** Whether the hero can take it now. */
    get available(): boolean {
        return !this._taken && !this._waiting;
    }

    protected override onStart(): void {
        this._taken = false;
        this._waiting = this.dropped;
        this._baseY = this.parent.transform.worldPosition[1];
        this._time = Math.random() * 3;
        this.parent.show = !this._waiting;
        Depth.place(this.parent, -1);
        // One kept hidden is not drawn: it loads its picture now, not when it is dropped.
        this.parent.getBehaviour(SpriteRendererBehaviour)?.sync();
    }

    /** Puts it on the ground at (x, y). */
    drop(x: number, y: number): void {
        if (this._taken) return;
        this._waiting = false;
        this._baseY = y;
        this.parent.transform.setWorldPosition(x, y, this.parent.transform.worldPosition[2]);
        this.parent.show = true;
        Depth.place(this.parent, -1);
    }

    /** The hero walked over it. */
    take(game: RpgGame): void {
        if (!this.available) return;
        this._taken = true;
        this.parent.show = false;
        const kind = KINDS.includes(this.kind as ItemKind) ? (this.kind as ItemKind) : "coin";
        const [x, y] = this.parent.transform.worldPosition;
        game.onPickup.emit({ x, y });
        game.collect(kind, this.amount);
    }

    override update(dt: number): void {
        if (!this.available) return;
        this._time += dt;
        // A little bob, and a spin through the frames.
        const p = this.parent.transform.worldPosition;
        this.parent.transform.setWorldPosition(p[0], this._baseY + Math.sin(this._time * 3) * 0.06, p[2]);
        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite && sprite.frameCount > 1) sprite.frame = Math.floor(this._time * 8) % sprite.frameCount;
    }
}
