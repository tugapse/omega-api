import { entity, header, SceneEntity, ScriptBehaviour, tooltip, UiButton, UiCanvas, UiInteraction, UiLayout, UiRect, UiScroll, unit } from "omega-game-engine";
import { part } from "../core/parts";

/** On a screen lower than this the card's lines come closer together. */
const LOW = 560, LOW_GAP = 7;

/**
 * A screen over the game: a card in the middle of a canvas of its own. The
 * canvas is saved hidden (the eye in the scene tree shows it, to change it).
 */
export abstract class Screen extends ScriptBehaviour {
    @header("Card")
    @entity(UiScroll)
    card: SceneEntity | null = null;

    @tooltip("The button that Enter presses when the screen opens. The arrows go on from there.")
    @entity(UiButton)
    firstButton: SceneEntity | null = null;

    @tooltip("The card is this wide, or as wide as a narrower screen lets it be.")
    @unit("px")
    widest = 380;

    @tooltip("The space around the card.")
    @unit("px")
    around = 12;

    private _gap = 0;

    protected override onStart(): void {
        this._gap = part(this.card, UiLayout).gap;
        this.parent.show = false;
    }

    get visible(): boolean {
        return this.parent.show;
    }

    set visible(visible: boolean) {
        if (visible === this.visible) return;
        this.parent.show = visible;
        UiInteraction.focus(visible ? part(this.firstButton, UiButton) : null);
    }

    /** Keeps the card inside the screen. What does not fit slides. */
    override update(_dt: number): void {
        const canvas = this.parent.getBehaviour(UiCanvas)!;
        if (!this.visible || !canvas.width) return;
        const rect = part(this.card, UiRect), room = canvas.height - 2 * this.around;
        rect.size = { x: Math.min(this.widest, canvas.width - 2 * this.around), y: room };
        rect.fitHeight = part(this.card, UiScroll).content.y <= room;
        part(this.card, UiLayout).gap = canvas.height < LOW ? LOW_GAP : this._gap;
    }
}
