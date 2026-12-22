import { ClassMetadata, ClassType, SpriteRendererBehaviour } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { Facing, Facings } from "../rules/Facing";
import { Interactable } from "./Interactable";

/**
 * A villager who says a few lines. Write the lines in `lines`, one per "|".
 * Its sprite is a character sheet: a row per facing, as the hero's.
 */
export class Npc extends Interactable {
    static metadata: ClassMetadata = {
        name: "Npc", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "Someone to talk to: says its lines, one per '|', facing the hero.",
    };

    /** The name the dialogue box shows. */
    speaker = "Villager";
    /** What it says, one line per "|". */
    lines = "Hello!";

    private _idle = 0;

    constructor(className = "Npc") {
        super(className);
    }

    prompt(_game: RpgGame): string {
        return `Talk to ${this.speaker}`;
    }

    interact(game: RpgGame, heroX: number, heroY: number): void {
        this.face(Facings.towards(this.x, this.y, heroX, heroY));
        game.say(this.speaker, this.say(game));
    }

    /** The lines for this talk. */
    protected say(_game: RpgGame): string[] {
        return this.lines.split("|").map((line) => line.trim()).filter(Boolean);
    }

    protected face(facing: Facing): void {
        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite) sprite.frame = Facings.frame(facing, false, 0);
        this._idle = 4;
    }

    protected override onUpdate(dt: number): void {
        // After a while it looks back down the street.
        if (this._idle > 0 && (this._idle -= dt) <= 0) this.face(Facing.Down);
    }
}
