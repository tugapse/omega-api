import { entity, header, SceneEntity, ScriptBehaviour, tooltip, UiCanvas, UiLayout, UiRect, UiScroll, unit } from "omega-game-engine";
import { part } from "./parts";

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

    @tooltip("The card is this wide, or as wide as a narrower screen lets it be.")
    @unit("px")
    widest = 380;

    @tooltip("The space around the card.")
    @unit("px")
    around = 12;

    private _gap = 0;

    protected override onStart(): void {
        this._gap = part(this.card, UiLayout).gap;
        this.visible = false;
    }

    get visible(): boolean {
        return this.parent.show;
    }

    set visible(visible: boolean) {
        this.parent.show = visible;
    }

    /** The width of what is in the card. */
    protected get inside(): number {
        const { left, right } = part(this.card, UiLayout).padding;
        return part(this.card, UiRect).size.x - left - right;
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
