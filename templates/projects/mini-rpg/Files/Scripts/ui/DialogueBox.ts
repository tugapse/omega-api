import { ClassMetadata, ClassType, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiButton, UiCanvas, UiInteraction, UiRect, UiText, unit } from "omega-game-engine";
import { part } from "../core/parts";
import { RpgGame } from "../game/RpgGame";
import { Dialogue } from "../rules/Dialogue";

/** What someone says, one line at a time. A click on it goes on, as the key "use" does. */
export class DialogueBox extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "DialogueBox", type: ClassType.EntityBehaviour, path: "Mini RPG/UI",
        description: "Shows the line that someone says.",
    };

    @entity(UiButton) box: SceneEntity | null = null;

    @header("Texts")
    @entity(UiText) speaker: SceneEntity | null = null;
    @entity(UiText) line: SceneEntity | null = null;

    @tooltip("Says whether there is more to read.")
    @entity(UiText) next: SceneEntity | null = null;

    @header("Size")
    @tooltip("The box is this wide, or as wide as a narrower screen lets it be.")
    @unit("px")
    widest = 640;

    protected override onStart(): void {
        this.own(part(this.box, UiButton).onClick.subscribe(() => {
            this.need(RpgGame).dialogue.next();
            // The box does not keep the keyboard: Enter would press it, and be "use" as well.
            UiInteraction.focus(null);
        }));
    }

    show({ current, more }: Dialogue): void {
        this.box!.active = !!current;
        if (!current) return;
        const screen = UiCanvas.of(this.parent)?.width || this.widest, rect = part(this.box, UiRect);
        rect.size = { ...rect.size, x: Math.min(this.widest, screen - 24) };
        this.speaker!.active = !!current.speaker;
        part(this.speaker, UiText).text = current.speaker;
        part(this.line, UiText).text = current.text;
        part(this.next, UiText).text = more > 0 ? "E · more" : "E · close";
    }
}
