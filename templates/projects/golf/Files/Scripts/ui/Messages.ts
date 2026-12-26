import { Color, SceneEntity, UiAppear, UiLayout, UiPanel, UiText } from "omega-game-engine";
import type { Outcome } from "../rules/outcome";
import { Fader } from "./Fader";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

const HINTS = [["↔", "drag to aim"], ["↓", "drag down for power"], ["↑", "flick up to hit"], ["↗", "slant it to curve"]];
/** Seconds that a turn is announced for. */
const BANNER = 1.2;

/** The words in the middle and bottom of the screen: the hole, the results, the turns and the controls. */
export class Messages {
    private readonly result: SceneEntity;
    private readonly title: UiText;
    private readonly note: UiText;
    private readonly pop = Object.assign(new UiAppear(), { offset: { x: 0, y: 0 }, ease: "back", duration: 0.45 });
    private readonly intro: Fader;
    private readonly introTexts: UiText[];
    private readonly banner: Fader;
    private readonly bannerText: UiText;
    private readonly bannerLine = Object.assign(new UiPanel(), { radius: 2, blocksPointer: false });
    private readonly hint: SceneEntity;

    constructor(private readonly kit: UiKit, parent: SceneEntity) {
        const { fg, gold, cyan } = Looks.INK;
        this.result = this.middle(parent, "Result", 0.28, 8);
        this.result.addBehaviour(this.pop);
        this.title = kit.text(this.result, "", Looks.display(38, gold));
        this.note = kit.text(kit.chip(this.result, "Note"), "", Looks.body(16, fg, { weight: 700 }));
        this.result.active = false;

        const intro = this.middle(parent, "Intro", 0.2, 2), small = Looks.display(15, gold, { letterSpacing: 0.1, ...Looks.lifted });
        this.introTexts = [small, Looks.display(40, fg, Looks.glow(cyan)), small].map((look) => kit.text(intro, "", look));
        this.intro = new Fader(intro);

        const banner = this.middle(parent, "Turn", 0.28, 10);
        this.bannerText = kit.text(banner, "", Looks.display(26, fg, Looks.lifted));
        kit.add(banner, "Colour", (rect) => { rect.size = { x: 140, y: 4 }; }, this.bannerLine);
        this.banner = new Fader(banner);

        this.hint = kit.stack(parent, "Controls", { direction: "row", gap: 6 }, (rect) => {
            fit(rect);
            rect.anchorTo("bottom", { x: 0, y: 78 });
        });
        for (const pair of [HINTS.slice(0, 2), HINTS.slice(2)]) this.addHints(pair);
    }

    /** A column in the middle, with its top at a part of the screen's height. */
    private middle(parent: SceneEntity, name: string, top: number, gap: number): SceneEntity {
        return this.kit.stack(parent, name, { gap }, (rect) => {
            fit(rect);
            rect.anchorMin = { x: 0.5, y: top };
            rect.anchorMax = { x: 0.5, y: top };
            rect.pivot = { x: 0.5, y: 0 };
        });
    }

    private addHints(hints: string[][]): void {
        const row = this.kit.stack(this.hint, "Row", { direction: "row", gap: 6 });
        for (const [icon, text] of hints) {
            const chip = this.kit.chip(row, text);
            this.kit.text(chip, icon, Looks.body(12, Looks.INK.cyan, { weight: 700 }));
            this.kit.text(chip, text, Looks.body(12, Looks.INK.muted));
        }
    }

    /** The controls take two lines on a narrow screen. */
    arrange(narrow: boolean): void {
        this.hint.getBehaviour(UiLayout)!.direction = narrow ? "column" : "row";
    }

    showResult({ title, note, joy }: Outcome): void {
        const { pink, gold } = Looks.INK, great = joy > 1, ink = great ? pink : gold;
        this.title.text = title;
        this.note.text = note;
        Object.assign(this.title, { size: great ? 52 : 38, color: Looks.color(ink) }, great ? Looks.glow(pink) : Looks.lifted);
        this.pop.scale = great ? 0.4 : 0.85;
        this.result.active = true;
    }

    hideResult(): void {
        this.result.active = false;
    }

    showIntro(over: string, title: string, under: string): void {
        [over, title, under].forEach((text, i) => { this.introTexts[i].text = text; });
    }

    set introVisible(visible: boolean) {
        void (visible ? this.intro.show() : this.intro.hide());
    }

    announce(text: string, [r, g, b]: number[]): void {
        this.bannerText.text = text;
        this.bannerLine.color = new Color(r, g, b);
        void this.banner.show(BANNER);
    }

    set hintVisible(visible: boolean) {
        this.hint.active = visible;
    }
}
