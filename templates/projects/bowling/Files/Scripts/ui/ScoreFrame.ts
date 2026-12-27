import { ClassMetadata, ClassType, Color, entity, SceneEntity, ScriptBehaviour, tooltip, UiPanel, UiText } from "omega-game-engine";
import { part, partsIn } from "../core/parts";
import { FrameView } from "../rules/scoring";

/** One of the ten frames of the scoreboard. */
export class ScoreFrame extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "ScoreFrame", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "A frame of the scoreboard: its marks and the total so far.",
    };

    @tooltip("Holds one text for each ball.")
    @entity marks: SceneEntity | null = null;

    @entity(UiText) total: SceneEntity | null = null;

    @tooltip("The colour of the frame being played.")
    current = new Color(0.07, 0.24, 0.31, 0.95);

    private _color: Color | null = null;

    fill({ marks, total }: FrameView, isCurrent: boolean): void {
        partsIn(this.marks!, UiText).forEach((text, i) => { text.text = marks[i] ?? ""; });
        part(this.total, UiText).text = total === null ? "" : String(total);

        const panel = this.parent.getBehaviour(UiPanel)!;
        this._color ??= panel.color;
        panel.color = isCurrent ? this.current : this._color;
    }
}
