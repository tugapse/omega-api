import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { Dialogue } from "../rules/Dialogue";
import { Health } from "../rules/Health";
import { Inventory, ItemKind } from "../rules/Inventory";
import { Quest } from "../rules/Quest";

/**
 * The state of one game: what the hero carries, their hearts, the quest and
 * who is talking. The other behaviours find it in the scene and change it;
 * the HUD shows it.
 */
export class RpgGame extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RpgGame", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "The game's state: inventory, hearts, the quest and the dialogue on show.",
    };

    /** The hero's hearts. */
    maxHearts = 5;
    /** How many mushrooms the elder asks for. */
    mushroomsWanted = 3;

    /** A short message for the HUD ("+1 mushroom"). */
    readonly _toast = new Signal<string>();
    /** The hero fainted: the HUD shows it for a moment. */
    readonly _fainted = new Signal<void>();

    private _inventory = new Inventory();
    private _health = new Health(5);
    private _quest = new Quest(3);
    private _dialogue = new Dialogue();

    constructor() {
        super("RpgGame");
    }

    get inventory(): Inventory { return this._inventory; }
    get health(): Health { return this._health; }
    get quest(): Quest { return this._quest; }
    get dialogue(): Dialogue { return this._dialogue; }
    /** Nothing moves while someone talks. */
    get paused(): boolean { return this._dialogue.open; }

    protected override onStart(): void {
        this._inventory = new Inventory();
        this._health = new Health(this.maxHearts);
        this._quest = new Quest(this.mushroomsWanted);
        this._dialogue = new Dialogue();
    }

    protected override onUpdate(dt: number): void {
        if (!this.paused) this._health.step(dt);
    }

    /** The hero picked something up. */
    collect(kind: ItemKind, amount = 1): void {
        if (kind === "heart") this._health.heal(amount);
        else this._inventory.add(kind, amount);
        const names: Record<ItemKind, string> = { coin: "coin", mushroom: "mushroom", heart: "heart", key: "key" };
        this._toast.emit(`+${amount} ${names[kind]}${amount === 1 ? "" : "s"}`);
    }

    say(speaker: string, lines: string[]): void {
        this._dialogue.say(speaker, lines);
    }

    toast(text: string): void {
        this._toast.emit(text);
    }

    /** Out of hearts: back on their feet, with every heart. */
    faint(): void {
        this._health.restore();
        this._fainted.emit();
    }
}
