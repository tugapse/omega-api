import { ClassMetadata, ClassType, entity, SceneEntity, ScriptBehaviour, UiText } from "omega-game-engine";
import { part } from "../core/parts";

/** What the key "use" would do here: "Talk to the Elder". */
export class UsePrompt extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "UsePrompt", type: ClassType.EntityBehaviour, path: "Mini RPG/UI",
        description: "Shows what the hero can use.",
    };

    @entity box: SceneEntity | null = null;
    @entity(UiText) words: SceneEntity | null = null;

    show(prompt: string): void {
        this.box!.active = !!prompt;
        part(this.words, UiText).text = prompt;
    }
}
