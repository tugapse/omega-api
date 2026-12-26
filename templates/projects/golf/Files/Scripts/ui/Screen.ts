import { SceneEntity, UiLayout, UiPanel, UiScroll } from "omega-game-engine";
import { Looks } from "./Looks";
import { RectEdit, sides, UiKit } from "./UiKit";

/** Space left around the card, and inside it. */
const AROUND = 12, INSIDE = 18;

/** A screen over the game: a veil and a card in the middle, with its content in a column that slides when it does not fit. */
export abstract class Screen {
    protected readonly card: SceneEntity;
    private readonly root: SceneEntity;
    private readonly scroll = new UiScroll();
    private readonly layout: UiLayout;

    constructor(protected readonly kit: UiKit, name: string, private readonly widest = 380) {
        this.root = kit.canvas(name, 10, true);
        const veil = Object.assign(new UiPanel(), { radius: 0, color: Looks.color("#07050d", 0.6) });
        kit.add(this.root, "Veil", (rect) => rect.anchorTo("stretch"), veil);
        const glass = Looks.glass(16, Looks.INK.lime, 0.9);
        glass.borderColor = Looks.color(Looks.INK.lime, 0.5);
        this.card = kit.stack(this.root, "Card", { align: "stretch", justify: "start", gap: 10, padding: sides(INSIDE) }, (rect) => rect.anchorTo("center"), glass, this.scroll);
        this.layout = this.card.getBehaviour(UiLayout)!;
        this.root.active = false;
    }

    get visible(): boolean {
        return this.root.active;
    }

    set visible(visible: boolean) {
        this.root.active = visible;
        if (visible) this.fitScreen();
    }

    /** The width of what is in the card. */
    protected get inside(): number {
        return Math.min(this.widest, this.kit.width - 2 * AROUND) - 2 * INSIDE;
    }

    /** Keeps the card inside the screen; call it every frame. */
    fitScreen(): void {
        if (!this.root.active) return;
        const rect = UiKit.rectOf(this.card), room = this.kit.height - 2 * AROUND, short = this.kit.height < 560;
        this.layout.gap = short ? 7 : 10;
        rect.size = { x: this.inside + 2 * INSIDE, y: room };
        rect.fitHeight = this.scroll.content.y <= room;
    }

    protected title(text: string): ReturnType<UiKit["text"]> {
        return this.kit.text(this.card, text, Looks.display(26, Looks.INK.gold));
    }

    /** A text of several lines. */
    protected paragraph(ink: string, edit?: RectEdit): ReturnType<UiKit["text"]> {
        return this.kit.text(this.card, "", Looks.body(13, ink, { wrap: true }), (rect) => {
            rect.fitHeight = true;
            edit?.(rect);
        });
    }
}
