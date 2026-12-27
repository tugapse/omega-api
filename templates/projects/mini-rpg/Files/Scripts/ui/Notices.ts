import { ClassMetadata, ClassType, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiText, unit } from "omega-game-engine";
import { part } from "../core/parts";
import { Fader } from "./Fader";

/** The words that come and go: what was picked up, how to play, and that the hero fainted. */
export class Notices extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Notices", type: ClassType.EntityBehaviour, path: "Mini RPG/UI",
        description: "Shows short messages for a moment.",
    };

    @header("What was picked up")
    @entity(UiText) toast: SceneEntity | null = null;

    @unit("s")
    toastTime = 1.4;

    @header("How to play")
    @entity controls: SceneEntity | null = null;

    @tooltip("How long the controls are explained for, when the game starts.")
    @unit("s")
    controlsTime = 8;

    @header("Out of hearts")
    @entity faint: SceneEntity | null = null;

    @unit("s")
    faintTime = 1.2;

    private _toast!: Fader;
    private _faint!: Fader;

    protected override onStart(): void {
        this._toast = new Fader(this.toast!);
        this._faint = new Fader(this.faint!);
    }

    protected override onReady(): void {
        void new Fader(this.controls!).show(this.controlsTime);
    }

    show(text: string): void {
        part(this.toast, UiText).text = text;
        void this._toast.show(this.toastTime);
    }

    showFaint(): void {
        void this._faint.show(this.faintTime);
    }
}
