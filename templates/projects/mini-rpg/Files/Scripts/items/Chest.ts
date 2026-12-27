import { ClassMetadata, ClassType, range, SpriteRendererBehaviour, tooltip } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { Interactable } from "../npc/Interactable";

/** The garden's chest: opening it ends the quest. Its sprite's frame 0 is shut, 1 open. */
export class Chest extends Interactable {
    static metadata: ClassMetadata = {
        name: "Chest", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "A chest with coins in it; opening it completes the quest.",
    };

    @tooltip("The coins inside.")
    @range(0, 200, 1)
    coins = 50;

    private _opened = false;

    protected override onStart(): void {
        this._opened = false;
        this.frame();
        super.onStart();
    }

    prompt(_game: RpgGame): string {
        return this._opened ? "" : "Open the chest";
    }

    interact(game: RpgGame): void {
        if (this._opened) return;
        this._opened = true;
        this.frame();
        game.inventory.add("coin", this.coins);
        game.quest.finish();
        game.onChest.emit({ x: this.x, y: this.y });
        game.say("", [`You found ${this.coins} coins and the Elder's old lucky charm!`, "Quest complete. Thanks for playing!"]);
    }

    private frame(): void {
        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite) sprite.frame = this._opened ? 1 : 0;
    }
}
