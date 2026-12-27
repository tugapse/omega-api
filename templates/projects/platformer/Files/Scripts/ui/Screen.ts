import { SceneEntity, UiAppear, UiLayout, UiPanel, UiScroll } from "omega-game-engine";
import { Looks } from "./Looks";
import { sides, UiKit } from "./UiKit";

/** Space left around the card, and inside it. */
const AROUND = 12, INSIDE = 18;

export interface ScreenLook {
    /** The most it is wide. */
    widest: number;
    /** How dark the game gets behind it. */
    veil: number;
    /** Without glass the content is right over the game. */
    glass: boolean;
}

/**
 * A screen over the game: a veil and a card in the middle, with its content in
 * a column that slides when it does not fit. While it is shown the arrows and
 * the controller go through its buttons, starting at `first`.
 */
export abstract class Screen {
    protected readonly card: SceneEntity;
    /** The button that Enter presses when the screen opens. */
    protected first: SceneEntity | null = null;
    private readonly root: SceneEntity;
    private readonly scroll = new UiScroll();
    private readonly layout: UiLayout;
    private readonly look: ScreenLook;

    constructor(protected readonly kit: UiKit, name: string, look: Partial<ScreenLook> = {}) {
        this.look = { widest: 380, veil: 0.45, glass: true, ...look };
        this.root = kit.canvas(name, 10, true);
        const veil = Object.assign(new UiPanel(), { radius: 0, color: Looks.color("#080612", this.look.veil) });
        kit.add(this.root, "Veil", (rect) => rect.anchorTo("stretch"), veil);
        const layout = { align: "stretch", justify: "start", gap: 10, padding: sides(INSIDE) } as const;
        this.card = kit.stack(this.root, "Card", layout, (rect) => rect.anchorTo("center"), ...this.behaviours());
        this.layout = this.card.getBehaviour(UiLayout)!;
        this.root.active = false;
    }

    /** The glass, with a teal edge, that pops up. */
    private behaviours(): (UiPanel | UiAppear | UiScroll)[] {
        const appear = Object.assign(new UiAppear(), { scale: 0.7, offset: { x: 0, y: 0 }, duration: 0.35, ease: "back" });
        return this.look.glass ? [Looks.glass(20, Looks.INK.teal, 0.88), appear, this.scroll] : [this.scroll];
    }

    get visible(): boolean {
        return this.root.active;
    }

    set visible(visible: boolean) {
        if (visible === this.root.active) return;
        this.root.active = visible;
        if (visible) this.fitScreen();
        UiKit.focus(visible ? this.first : null);
    }

    /** The width of what is in the card. */
    protected get inside(): number {
        return Math.min(this.look.widest, this.kit.width - 2 * AROUND) - 2 * INSIDE;
    }

    /** Keeps the card inside the screen; call it every frame. */
    fitScreen(): void {
        if (!this.root.active) return;
        const rect = UiKit.rectOf(this.card), room = this.kit.height - 2 * AROUND, short = this.kit.height < 560;
        this.layout.gap = short ? 7 : 10;
        rect.size = { x: this.inside + 2 * INSIDE, y: room };
        rect.fitHeight = this.scroll.content.y <= room;
    }

    protected title(text: string, size = 28): void {
        this.kit.text(this.card, text, Looks.display(size, Looks.INK.gold, Looks.glow(Looks.INK.gold, 0.5)));
    }
}
