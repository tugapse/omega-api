import { ClassMetadata, ClassType, Color, header, ScriptBehaviour, UiPanel, UiText } from "omega-game-engine";
import { partsIn } from "../core/parts";

/** Lights a button that is chosen or switched on. Unlit, it looks as it was made in the editor. */
export class ButtonLight extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "ButtonLight", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "The colours of this button while it is on.",
    };

    @header("While it is on")
    panel = new Color(0.047, 0.035, 0.094, 0.4);
    border = new Color(0.176, 0.886, 1, 1);
    text = new Color(0.176, 0.886, 1, 1);

    private _unlit: { panel: Color; border: Color; text: Color } | null = null;

    set on(on: boolean) {
        const panel = this.parent.getBehaviour(UiPanel)!, [text] = partsIn(this.parent, UiText);
        this._unlit ??= { panel: panel.color, border: panel.borderColor, text: text.color };
        const colors = on ? this : this._unlit;
        panel.color = colors.panel;
        panel.borderColor = colors.border;
        text.color = colors.text;
    }
}
