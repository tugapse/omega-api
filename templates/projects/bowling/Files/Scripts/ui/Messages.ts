import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiAppear, UiCanvas, UiPanel, UiRect, UiText, unit } from "omega-game-engine";
import { part, partsIn } from "../core/parts";
import { RollResult } from "../rules/results";
import { describeThrow, ThrowParams } from "../rules/throwing";
import { Fader } from "./Fader";

/** The words in the middle and at the bottom of the screen: the results, the turns, the throw and the controls. */
export class Messages extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Messages", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "Shows the results, the turns, the throw and the controls.",
    };

    @header("Result of a ball")
    @tooltip("Everything about the result.")
    @entity(UiAppear) resultBox: SceneEntity | null = null;

    @tooltip("For most balls.")
    @entity(UiText) result: SceneEntity | null = null;

    @tooltip("For strikes and spares.")
    @entity(UiText) greatResult: SceneEntity | null = null;

    @tooltip("Holds the notes under the result: the points, a new level.")
    @entity notes: SceneEntity | null = null;

    @header("Whose turn it is")
    @entity(UiRect) turnBox: SceneEntity | null = null;
    @entity(UiText) turn: SceneEntity | null = null;

    @tooltip("The line in the player's colour.")
    @entity(UiPanel) turnLine: SceneEntity | null = null;

    @tooltip("How long a turn is announced for.")
    @unit("s")
    turnTime = 1.3;

    @header("While the ball goes")
    @entity(UiRect) replay: SceneEntity | null = null;
    @entity thrown: SceneEntity | null = null;

    @header("How to play")
    @entity controls: SceneEntity | null = null;

    @tooltip("On a lower screen there is no room for the controls.")
    @unit("px")
    controlsNeed = 520;

    private _turn!: Fader;
    private _hint = false;
    private _time = 0;

    protected override onStart(): void {
        this._turn = new Fader(this.turnBox!);
        this.hideResult();
    }

    showResult({ title, notes, strike, spare }: RollResult): void {
        const isGreat = strike || spare;
        this.result!.active = !isGreat;
        this.greatResult!.active = isGreat;
        part(isGreat ? this.greatResult : this.result, UiText).text = title;

        // Each note is a text in a box of its own.
        partsIn(this.notes!, UiText).forEach((text, i) => {
            text.parent.transform.parent!.parentEntity!.active = i < notes.length;
            text.text = notes[i] ?? "";
        });
        // The best balls come in from farther away.
        part(this.resultBox, UiAppear).scale = isGreat ? 0.4 : 0.85;
        this.resultBox!.active = true;
    }

    hideResult(): void {
        this.resultBox!.active = false;
    }

    announce(text: string, [r, g, b]: number[]): void {
        part(this.turn, UiText).text = text;
        part(this.turnLine, UiPanel).color = new Color(r, g, b);
        void this._turn.show(this.turnTime);
    }

    showThrow(thrown: ThrowParams): void {
        partsIn(this.thrown!, UiText)[0].text = describeThrow(thrown);
    }

    set thrownVisible(visible: boolean) {
        this.thrown!.active = visible;
    }

    set replayVisible(visible: boolean) {
        this.replay!.active = visible;
        this._time = 0;
    }

    set hintVisible(visible: boolean) {
        this._hint = visible;
    }

    override update(dt: number): void {
        const height = UiCanvas.of(this.parent)?.height ?? 0;
        this.controls!.active = this._hint && height > this.controlsNeed;
        // "REPLAY" blinks slowly.
        this._time += dt;
        part(this.replay, UiRect).opacity = 0.675 + 0.325 * Math.cos(this._time * 5.2);
    }
}
