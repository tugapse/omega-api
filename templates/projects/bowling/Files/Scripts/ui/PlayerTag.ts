import { ClassMetadata, ClassType, Color, entity, SceneEntity, ScriptBehaviour, UiPanel, UiText } from "omega-game-engine";
import { part } from "../core/parts";

/** A player under the scoreboard: their colour, name and score. */
export class PlayerTag extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PlayerTag", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "A player's colour, name and score.",
    };

    @entity(UiPanel) dot: SceneEntity | null = null;
    @entity(UiText) label: SceneEntity | null = null;

    /** The colour of the player who is on the scoreboard, and of the others. */
    shown = new Color(0.965, 0.945, 1);
    waiting = new Color(0.663, 0.639, 0.741);

    fill(text: string, [r, g, b]: number[], isShown: boolean): void {
        const label = part(this.label, UiText);
        part(this.dot, UiPanel).color = new Color(r, g, b);
        label.text = text;
        label.color = isShown ? this.shown : this.waiting;
        label.weight = isShown ? 700 : 400;
    }
}
