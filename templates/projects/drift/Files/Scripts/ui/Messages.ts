import { ClassMetadata, ClassType, entity, header, SceneEntity, ScriptBehaviour, UiText } from "omega-game-engine";
import { part } from "../core/parts";

/** A message on its way to the screen. */
interface Message {
    text: string;
    note: string;
    seconds: number;
}

/** A few words in the middle of the screen for a moment: "Go!", the time of a lap, "Last lap". */
export class Messages extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Messages", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Shows a few words for a moment.",
    };

    @header("Parts")
    @entity box: SceneEntity | null = null;
    @entity(UiText) text: SceneEntity | null = null;
    @entity(UiText) note: SceneEntity | null = null;

    private _left = 0;
    /** Shown once what is there has gone. */
    private _next: Message | null = null;

    protected override onStart(): void {
        this.clear();
    }

    clear(): void {
        this._left = 0;
        this._next = null;
        this.box!.active = false;
    }

    show(text: string, note = "", seconds = 2.2): void {
        part(this.text, UiText).text = text;
        part(this.note, UiText).text = note;
        this.box!.active = true;
        this._left = seconds;
    }

    showNext(text: string, note = "", seconds = 1.6): void {
        this._next = { text, note, seconds };
    }

    refresh(dt: number): void {
        if (this._left <= 0) return;
        this._left -= dt;
        if (this._left > 0) return;
        this.box!.active = false;
        const next = this._next;
        this._next = null;
        if (next) this.show(next.text, next.note, next.seconds);
    }
}
