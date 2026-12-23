import { SceneEntity, UiButton, UiLayout, UiPanel } from "omega-game-engine";
import { Looks } from "./Looks";
import { fit, sides, UiKit } from "./UiKit";

/** A card to pick: a title, a note, and why it cannot be picked yet. */
export interface Pick {
    title: string;
    note: string;
    chosen: boolean;
    onPick: () => void;
    /** Why it is closed; picked freely when missing. */
    closed?: string;
    /** A colour beside the title: a car's paint. */
    color?: string;
    /** The medals won on it: lap and drift, 0 to 3 each. */
    medals?: [number, number];
}

const MEDAL_INKS = ["#4a4360", "#cd7f32", "#c0c0c8", "#ffd23f"];

/** A grid of cards, filled again each time what can be picked changes. */
export class PickGrid {
    readonly root: SceneEntity;

    constructor(private readonly kit: UiKit, parent: SceneEntity, name: string, columns: number, private readonly cardWidth: number) {
        const layout = Object.assign(new UiLayout(), { direction: "grid" as const, columns, gap: 8, padding: sides(0), cell: { x: cardWidth, y: 66 } });
        this.root = kit.add(parent, name, fit, layout);
    }

    show(picks: Pick[]): void {
        this.kit.clear(this.root);
        for (const pick of picks) this.card(pick);
    }

    private card(pick: Pick): void {
        const ink = Looks.INK, kit = this.kit;
        const panel = Object.assign(new UiPanel(), Looks.glass(10, pick.chosen ? ink.cyan : ink.line), {
            color: Looks.color(pick.chosen ? "#14324a" : ink.dark, 0.85),
        });
        const button = new UiButton();
        button.interactable = !pick.closed;
        button.onClick.subscribe(pick.onPick);
        const card = kit.stack(this.root, pick.title, { gap: 2, padding: sides(10, 6), align: "start" }, (rect) => {
            rect.size = { x: this.cardWidth, y: 66 };
        }, panel, button);
        UiKit.rectOf(card).opacity = pick.closed ? 0.45 : 1;
        const title = kit.stack(card, "Title", { direction: "row", gap: 6 });
        if (pick.color) {
            const swatch = Object.assign(new UiPanel(), { radius: 5, color: Looks.color(pick.color) });
            kit.add(title, "Paint", (rect) => { rect.size = { x: 10, y: 10 }; }, swatch);
        }
        kit.text(title, pick.title, Looks.body(14, ink.fg, { weight: 700 }));
        kit.text(card, pick.closed ?? pick.note, Looks.body(11, ink.muted, { align: "left", wrap: true }), (rect) => {
            rect.size.x = this.cardWidth - 20;
            rect.fitHeight = true;
        });
        if (pick.medals) this.medals(card, pick.medals);
    }

    private medals(card: SceneEntity, [lap, drift]: [number, number]): void {
        const row = this.kit.stack(card, "Medals", { direction: "row", gap: 4 });
        for (const [label, won] of [["lap", lap], ["drift", drift]] as const) {
            this.kit.text(row, label, Looks.body(11, Looks.INK.muted));
            this.kit.text(row, "●", Looks.body(13, MEDAL_INKS[won], { shadow: false }));
        }
    }
}
