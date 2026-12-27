import { ClassMetadata, ClassType, Resources, ScriptBehaviour } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { Hero } from "../hero/Hero";
import { Bag } from "./Bag";
import { DialogueBox } from "./DialogueBox";
import { Hearts } from "./Hearts";
import { Notices } from "./Notices";
import { QuestNote } from "./QuestNote";
import { UsePrompt } from "./UsePrompt";

/**
 * Keeps the parts of the interface up to date with the game. The parts are
 * entities of the prefab "HUD", each with a script of its own.
 */
export class RpgHud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RpgHud", type: ClassType.EntityBehaviour, path: "Mini RPG/UI",
        description: "Shows the state of the game: hearts, inventory, the quest and the dialogue.",
    };

    protected override onReady(): void {
        const game = this.need(RpgGame), notices = this.need(Notices);
        this.own(game.onToast.on((text) => notices.show(text)));
        this.own(game.onFaint.on(() => notices.showFaint()));
        // The keys work from the start, without a click on the game.
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    override update(): void {
        const game = this.need(RpgGame), { inventory, health, quest, dialogue } = game;
        this.need(Hearts).show(health.hearts, health.maxHearts);
        this.need(Bag).show(inventory, quest.stage !== "unknown");
        this.need(QuestNote).show(quest.goal(inventory));
        this.need(DialogueBox).show(dialogue);
        // Nothing to use while someone talks.
        this.need(UsePrompt).show(dialogue.open ? "" : this.find(Hero)?.nearest(game)?.prompt ?? "");
    }
}
