import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiAppear, UiCanvas, UiPanel, UiText, unit } from "omega-game-engine";
import type { Outcome } from "../rules/outcome";
import { Fader } from "./Fader";
import { part } from "./parts";

/** The words in the middle and at the bottom of the screen: the hole, the results, the turns and the controls. */
export class Messages extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Messages", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "Shows the hole, the results, the turns and the controls.",
    };

    @header("Result of a shot")
    @tooltip("For most shots.")
    @entity(UiText) result: SceneEntity | null = null;

    @tooltip("For the best shots.")
    @entity(UiText) greatResult: SceneEntity | null = null;

    @entity(UiText) resultNote: SceneEntity | null = null;

    @header("Before a hole")
    @entity(UiText) introOver: SceneEntity | null = null;
    @entity(UiText) introTitle: SceneEntity | null = null;
    @entity(UiText) introUnder: SceneEntity | null = null;

    @header("Whose turn it is")
    @entity(UiText) turn: SceneEntity | null = null;

    @tooltip("The line in the player's colour.")
    @entity(UiPanel) turnLine: SceneEntity | null = null;

    @tooltip("How long a turn is announced for.")
    @unit("s")
    turnTime = 1.2;

    @header("How to play")
    @entity controls: SceneEntity | null = null;

    @tooltip("On a lower screen there is no room for the controls.")
    @unit("px")
    controlsNeed = 440;

    private _intro!: Fader;
    private _turn!: Fader;
    private _hint = false;

    protected override onStart(): void {
        this._intro = new Fader(Messages.boxOf(this.introTitle!));
        this._turn = new Fader(Messages.boxOf(this.turn!));
        this.hideResult();
    }

    showResult({ title, note, joy }: Outcome): void {
        const isGreat = joy > 1, box = Messages.boxOf(this.result!);
        this.result!.active = !isGreat;
        this.greatResult!.active = isGreat;
        part(isGreat ? this.greatResult : this.result, UiText).text = title;
        part(this.resultNote, UiText).text = note;
        // The best shots come in from farther away.
        box.getBehaviour(UiAppear)!.scale = isGreat ? 0.4 : 0.85;
        box.active = true;
    }

    hideResult(): void {
        Messages.boxOf(this.result!).active = false;
    }

    showIntro(over: string, title: string, under: string): void {
        part(this.introOver, UiText).text = over;
        part(this.introTitle, UiText).text = title;
        part(this.introUnder, UiText).text = under;
    }

    set introVisible(visible: boolean) {
        void (visible ? this._intro.show() : this._intro.hide());
    }

    announce(text: string, [r, g, b]: number[]): void {
        part(this.turn, UiText).text = text;
        part(this.turnLine, UiPanel).color = new Color(r, g, b);
        void this._turn.show(this.turnTime);
    }

    set hintVisible(visible: boolean) {
        this._hint = visible;
    }

    override update(): void {
        const height = UiCanvas.of(this.parent)?.height ?? 0;
        this.controls!.active = this._hint && height > this.controlsNeed;
    }

    /** The column a text is in. */
    private static boxOf(text: SceneEntity): SceneEntity {
        return text.transform.parent!.parentEntity!;
    }
}
