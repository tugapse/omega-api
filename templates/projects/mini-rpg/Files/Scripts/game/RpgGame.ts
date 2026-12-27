import { ClassMetadata, ClassType, hidden, range, ScriptBehaviour, Signal, tooltip } from "omega-game-engine";
import { Dialogue } from "../rules/Dialogue";
import { Health } from "../rules/Health";
import { Inventory, ItemKind } from "../rules/Inventory";
import { Quest } from "../rules/Quest";

/** A point of the map. */
export interface Place {
    x: number;
    y: number;
}

/**
 * The state of one game: what the hero carries, their hearts, the quest and
 * who is talking. The other behaviours find it in the scene and change it;
 * the interface (ui/) shows it, and the particles (effects/) follow its signals.
 */
export class RpgGame extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RpgGame", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "The game's state: inventory, hearts, the quest and the dialogue on show.",
    };

    @range(1, 5, 1)
    maxHearts = 5;

    @tooltip("How many the Elder asks for.")
    @range(1, 5, 1)
    mushroomsWanted = 3;

    /** A short message ("+1 mushroom"). */
    @hidden readonly onToast = new Signal<string>();
    /** The hero ran out of hearts. */
    @hidden readonly onFaint = new Signal<void>();

    // What happened, and where.
    @hidden readonly onPickup = new Signal<Place>();
    @hidden readonly onSlimeHit = new Signal<Place & { beaten: boolean }>();
    @hidden readonly onChest = new Signal<Place>();

    private _inventory = new Inventory();
    private _health = new Health(5);
    private _quest = new Quest(3);
    private _dialogue = new Dialogue();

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

    override update(dt: number): void {
        if (!this.paused) this._health.step(dt);
    }

    /** The hero picked something up. */
    collect(kind: ItemKind, amount = 1): void {
        if (kind === "heart") this._health.heal(amount);
        else this._inventory.add(kind, amount);
        this.onToast.emit(`+${amount} ${kind}${amount === 1 ? "" : "s"}`);
    }

    say(speaker: string, lines: string[]): void {
        this._dialogue.say(speaker, lines);
    }

    toast(text: string): void {
        this.onToast.emit(text);
    }

    /** Out of hearts: back on their feet, with every heart. */
    faint(): void {
        this._health.restore();
        this.onFaint.emit();
    }
}
