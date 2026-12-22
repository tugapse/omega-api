import { ClassMetadata, ClassType } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { Npc } from "./Npc";

/** The village elder, who gives the quest: what he says follows it (see rules/Quest). */
export class Elder extends Npc {
    static metadata: ClassMetadata = {
        name: "Elder", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "The quest giver: asks for mushrooms and gives the garden key.",
    };

    constructor() {
        super("Elder");
        this.speaker = "Elder";
    }

    override prompt(game: RpgGame): string {
        return game.quest.stage === "gathering" && game.inventory.mushrooms >= game.quest.mushroomsWanted
            ? "Give the mushrooms to the Elder"
            : "Talk to the Elder";
    }

    protected override say(game: RpgGame): string[] {
        const talk = game.quest.talkToElder(game.inventory);
        if (talk.gaveKey) game.toast("Got the garden key");
        return talk.lines;
    }
}
