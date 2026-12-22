import { ClassMetadata, ClassType, SpriteRendererBehaviour } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { Interactable } from "../npc/Interactable";

/** A locked gate: a key opens it for good. Its sprite's frame 0 is shut, 1 open. */
export class Gate extends Interactable {
    static metadata: ClassMetadata = {
        name: "Gate", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "A locked gate that a key opens.",
    };

    private _open = false;

    constructor() {
        super("Gate");
    }

    protected override get blocks(): boolean {
        return !this._open;
    }

    protected override onStart(): void {
        this._open = false;
        this.show();
        super.onStart();
    }

    prompt(game: RpgGame): string {
        if (this._open) return "";
        return game.inventory.keys > 0 ? "Unlock the gate" : "Look at the gate";
    }

    interact(game: RpgGame): void {
        if (this._open) return;
        if (!game.inventory.take("key")) {
            game.say("", ["The gate is locked. Someone in the village must have the key."]);
            return;
        }
        this._open = true;
        this.show();
        this.updateBlocking();
        game.toast("The gate opens");
    }

    private show(): void {
        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite) sprite.frame = this._open ? 1 : 0;
    }
}
