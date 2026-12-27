import { ClassMetadata, ClassType, entity, header, SceneEntity, ScriptBehaviour, UiCanvas, UiRect, UiText, unit } from "omega-game-engine";
import { part } from "./parts";

/** Big words over the level that come and go: its name, "Checkpoint!", an extra life. */
export class Messages extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Messages", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Shows big words over the level for a moment.",
    };

    @header("Parts")
    @entity box: SceneEntity | null = null;
    @entity(UiText) title: SceneEntity | null = null;
    @entity(UiText) note: SceneEntity | null = null;

    @header("Movement")
    @unit("px") dropsFrom = 80;
    @unit("px") dropsTo = 110;

    /** Counts what was shown: an older word does not hide a newer one. */
    private _shown = 0;

    protected override onStart(): void {
        this.box!.active = false;
    }

    async flash(title: string, note = "", seconds = 1.4): Promise<void> {
        const mine = ++this._shown, rect = part(this.box, UiRect), tweens = UiCanvas.of(this.parent)!.tweens;
        part(this.title, UiText).text = title;
        part(this.note, UiText).text = note;
        this.note!.active = note !== "";
        this.box!.active = true;

        rect.opacity = 0;
        rect.position.y = this.dropsFrom;
        void tweens.to(rect, { opacity: 1 }, 0.2);
        await tweens.to(rect, { position: { y: this.dropsTo } }, 0.35, "back");
        if (mine !== this._shown) return;
        await tweens.to(rect, { opacity: 0 }, 0.3, "easeIn", seconds);
        if (mine === this._shown) this.box!.active = false;
    }

    clear(): void {
        this._shown++;
        this.box!.active = false;
    }
}
