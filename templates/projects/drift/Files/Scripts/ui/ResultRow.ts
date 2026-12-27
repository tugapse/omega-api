import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, UiText } from "omega-game-engine";
import { part } from "../core/parts";

/** A racer in a table of the results. */
export class ResultRow extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "ResultRow", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "A racer in a table: the name, and the time or the points.",
    };

    @header("Texts")
    @entity(UiText) racer: SceneEntity | null = null;
    @entity(UiText) value: SceneEntity | null = null;

    /** The colour of the player's row. */
    playerColor = new Color(1, 0.541, 0.239, 1);

    private _colors!: [Color, Color];

    protected override onStart(): void {
        this._colors = [part(this.racer, UiText).color, part(this.value, UiText).color];
    }

    show(name: string, value: string, isPlayer: boolean): void {
        const racer = part(this.racer, UiText), text = part(this.value, UiText);
        racer.text = name;
        text.text = value;
        racer.color = isPlayer ? this.playerColor : this._colors[0];
        text.color = isPlayer ? this.playerColor : this._colors[1];
    }
}
