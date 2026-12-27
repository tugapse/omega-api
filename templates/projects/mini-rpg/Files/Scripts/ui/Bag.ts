import { ClassMetadata, ClassType, entity, SceneEntity, ScriptBehaviour, UiText } from "omega-game-engine";
import { part } from "../core/parts";
import { Inventory } from "../rules/Inventory";

/** What the hero carries. Each slot is the number beside a picture. */
export class Bag extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Bag", type: ClassType.EntityBehaviour, path: "Mini RPG/UI",
        description: "Shows the coins, the mushrooms and the keys.",
    };

    @entity(UiText) coins: SceneEntity | null = null;
    @entity(UiText) mushrooms: SceneEntity | null = null;
    @entity(UiText) keys: SceneEntity | null = null;

    /** The mushrooms are there once the Elder has asked for them, or the hero has one. */
    show(inventory: Inventory, wantsMushrooms: boolean): void {
        this.fill(this.coins, inventory.coins, true);
        this.fill(this.mushrooms, inventory.mushrooms, wantsMushrooms || inventory.mushrooms > 0);
        this.fill(this.keys, inventory.keys, inventory.keys > 0);
    }

    /** Hides the picture together with its number. */
    private fill(number: SceneEntity | null, amount: number, visible: boolean): void {
        part(number, UiText).text = String(amount);
        number!.transform.parent!.parentEntity!.active = visible;
    }
}
