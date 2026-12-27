import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiButton, UiPanel, UiText } from "omega-game-engine";
import { part } from "../core/parts";

/** What a card says. */
export interface CardWords {
    note: string;
    isChosen: boolean;
    /** Why it cannot be picked yet; picked freely when missing. */
    closed?: string;
}

const MEDAL_COLORS = [[0.29, 0.263, 0.376], [0.804, 0.498, 0.196], [0.753, 0.753, 0.784], [1, 0.824, 0.247]];

/** A card of the menu: a cup, a track or a car. */
export class PickCard extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PickCard", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Offers a cup, a track or a car in the menu.",
    };

    @tooltip("The name of the cup, of the track's scene, or of the car in the garage.")
    pick = "";

    @header("Texts")
    @entity(UiText) title: SceneEntity | null = null;
    @entity(UiText) note: SceneEntity | null = null;

    @header("Medals of a track")
    @entity(UiText) lapMedal: SceneEntity | null = null;
    @entity(UiText) driftMedal: SceneEntity | null = null;

    @header("Paint of a car")
    @entity(UiPanel) swatch: SceneEntity | null = null;

    @header("While it is chosen")
    chosenColor = new Color(0.078, 0.196, 0.29, 0.85);
    chosenBorder = new Color(0.176, 0.886, 1, 1);

    private _color!: Color;
    private _border!: Color;

    protected override onStart(): void {
        part(this.title, UiText).text = this.pick;
        this._color = this.panel.color;
        this._border = this.panel.borderColor;
    }

    get button(): UiButton {
        return this.parent.getBehaviour(UiButton)!;
    }

    private get panel(): UiPanel {
        return this.parent.getBehaviour(UiPanel)!;
    }

    show({ note, isChosen, closed }: CardWords): void {
        part(this.note, UiText).text = closed ?? note;
        this.button.interactable = !closed;
        this.panel.color = isChosen ? this.chosenColor : this._color;
        this.panel.borderColor = isChosen ? this.chosenBorder : this._border;
    }

    /** Each medal is 0 (none) to 3 (gold). */
    showMedals(lap: number, drift: number): void {
        const colorOf = (medal: number) => { const [r, g, b] = MEDAL_COLORS[medal]; return new Color(r, g, b, 1); };
        part(this.lapMedal, UiText).color = colorOf(lap);
        part(this.driftMedal, UiText).color = colorOf(drift);
    }

    showPaint(paint: Color): void {
        part(this.swatch, UiPanel).color = paint;
    }
}
