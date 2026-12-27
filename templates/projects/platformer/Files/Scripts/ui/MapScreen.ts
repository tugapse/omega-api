import { SceneEntity, UiAppear, UiLayout, UiRect, UiText } from "omega-game-engine";
import { isOpen, levelNames, levelProgress, levelTitle, Progress, totals } from "../rules/progress";
import { LevelButton } from "./LevelButton";
import { Looks } from "./Looks";
import { Screen } from "./Screen";
import { SoundSwitches } from "./SoundSwitches";
import { fit, sides, UiKit } from "./UiKit";

/** Three worlds beside each other need this much. */
const WIDE = 720;
const HINT = "Arrows to run · Space to jump · Shift to run faster · Esc to pause";

export interface MapTexts {
    title: string;
    subtitle: string;
    worlds: string[];
}

/** The title of the game and its levels, a card for each world. */
export class MapScreen extends Screen {
    private readonly row: SceneEntity;
    private readonly cards = new Map<number, SceneEntity>();
    private readonly name: UiText;
    private wide: boolean | null = null;

    constructor(kit: UiKit, texts: MapTexts, scenes: readonly string[], progress: Progress, allOpen: boolean, play: (level: string) => void) {
        super(kit, "Map", { widest: 1000, veil: 0.12, glass: false });
        const { teal, fg, muted } = Looks.INK, levels = levelNames(scenes);
        this.name = kit.text(this.card, texts.title, Looks.display(54, teal, { ...Looks.glow(teal, 0.6), outline: 4, outlineColor: Looks.color(Looks.INK.dark, 0.8) }));
        kit.text(this.card, texts.subtitle, Looks.body(16, fg, { weight: 600, wrap: true, ...Looks.lifted }), (rect) => { rect.fitHeight = true; });
        this.row = kit.stack(this.card, "Worlds", { gap: 12, align: "start" }, (rect) => { rect.fitHeight = true; });

        levels.forEach((name, index) => {
            const { world } = levelTitle(name), open = allOpen || isOpen(progress, levels, index);
            const entry = { name, progress: levelProgress(progress, name), open, ink: MapScreen.inkOf(world) };
            const button = new LevelButton(kit, this.cardOf(world, texts.worlds[world - 1] ?? ""), entry, () => play(name));
            // Enter plays the first level that is not finished.
            if (!this.first || (open && !levels.slice(0, index).some((before) => !levelProgress(progress, before).done))) this.first = button.entity;
        });

        kit.text(this.card, HINT, Looks.body(13, fg, { wrap: true, ...Looks.lifted }), (rect) => { rect.fitHeight = true; });
        const { done, big, points } = totals(progress, levels);
        if (done) kit.text(this.card, `${done}/${levels.length} levels · ${big} big coins · ${points} points`, Looks.body(13, muted, Looks.lifted));
        new SoundSwitches(kit, this.card);
        this.visible = true;
    }

    private static inkOf(world: number): string {
        const { meadow, caves, clouds } = Looks.INK;
        return [meadow, caves, clouds][(world - 1) % 3];
    }

    private cardOf(world: number, name: string): SceneEntity {
        const known = this.cards.get(world);
        if (known) return known;
        const ink = MapScreen.inkOf(world), appear = Object.assign(new UiAppear(), { delay: 0.08 * this.cards.size });
        const card = this.kit.stack(this.row, `World ${world}`, { align: "stretch", gap: 7, padding: sides(12) }, fit, Looks.glass(16, ink, 0.72), appear);
        this.kit.text(card, `${world} · ${name}`, Looks.display(16, ink));
        this.cards.set(world, card);
        return card;
    }

    /** The worlds beside each other, or one under the other on a narrow screen. */
    override fitScreen(): void {
        super.fitScreen();
        const wide = this.kit.width >= WIDE;
        if (wide === this.wide || !this.row) return;
        this.wide = wide;
        this.name.size = wide ? 54 : 40;
        Object.assign(this.row.getBehaviour(UiLayout)!, { direction: wide ? "row" : "column", align: wide ? "start" : "stretch" });
        for (const card of this.cards.values()) MapScreen.fitCard(UiKit.rectOf(card), wide);
    }

    private static fitCard(rect: UiRect, wide: boolean): void {
        rect.fitWidth = false;
        rect.fitHeight = true;
        rect.size.x = 0;
        rect.grow = wide ? 1 : 0;
    }
}
