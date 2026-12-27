import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiButton, UiPanel, UiText } from "omega-game-engine";
import { LevelProgress, levelTitle } from "../rules/progress";
import { diamonds } from "./diamonds";
import { part } from "./parts";

/** A level on the map. For a new level, copy a button and write the name of its scene. */
export class LevelButton extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelButton", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Opens a level. The number and the title come from the name of its scene.",
    };

    @tooltip("The scene it opens, such as \"1-2 Hills\".")
    level = "";

    @tooltip("The colour of the edge once the level is finished.")
    doneColor = new Color(0.455, 0.824, 0.298, 1);

    @header("Texts")
    @entity(UiText) number: SceneEntity | null = null;
    @entity(UiText) title: SceneEntity | null = null;
    @entity(UiText) note: SceneEntity | null = null;
    @entity(UiText) bigCoins: SceneEntity | null = null;

    get button(): UiButton {
        return this.parent.getBehaviour(UiButton)!;
    }

    /** Shows what was done in the level, and whether it can be played. */
    show(progress: LevelProgress, isOpen: boolean): void {
        const { number, title } = levelTitle(this.level);
        part(this.number, UiText).text = number;
        part(this.title, UiText).text = title;
        part(this.bigCoins, UiText).text = diamonds(progress.big);
        part(this.note, UiText).text = !isOpen ? "Locked" : progress.best ? `Best: ${progress.best} points` : "New";
        this.button.interactable = isOpen;
        if (progress.done) this.parent.getBehaviour(UiPanel)!.borderColor = this.doneColor;
    }
}
