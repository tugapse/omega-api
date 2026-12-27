import { ClassMetadata, ClassType, entity, SceneEntity, ScriptBehaviour, UiText } from "omega-game-engine";
import { part } from "../core/parts";

/** What to do next, in the corner. */
export class QuestNote extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "QuestNote", type: ClassType.EntityBehaviour, path: "Mini RPG/UI",
        description: "Shows what the quest asks for.",
    };

    @entity box: SceneEntity | null = null;
    @entity(UiText) goal: SceneEntity | null = null;

    /** Without a goal there is no note. */
    show(goal: string): void {
        this.box!.active = !!goal;
        part(this.goal, UiText).text = goal;
    }
}
