import { SceneEntity, UiCanvas, UiText } from "omega-game-engine";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** Big words over the level that come and go: its name, "Checkpoint!", an extra life. */
export class Messages {
    private readonly box: SceneEntity;
    private readonly big: UiText;
    private readonly small: UiText;
    /** Counts what was shown: an older word does not hide a newer one. */
    private shown = 0;

    constructor(kit: UiKit, parent: SceneEntity) {
        const { gold, fg } = Looks.INK;
        this.box = kit.stack(parent, "Message", { gap: 2 }, (rect) => {
            fit(rect);
            rect.anchorTo("top", { x: 0, y: 110 });
            rect.opacity = 0;
        });
        this.big = kit.text(this.box, "", Looks.display(38, gold, { ...Looks.lifted, outline: 4, outlineColor: Looks.color(Looks.INK.dark, 0.85) }));
        this.small = kit.text(this.box, "", Looks.body(16, fg, { weight: 700, ...Looks.lifted }));
        this.box.active = false;
    }

    async flash(text: string, note = "", seconds = 1.4): Promise<void> {
        const mine = ++this.shown, rect = UiKit.rectOf(this.box);
        this.big.text = text;
        this.small.text = note;
        this.small.parent.active = note !== "";
        this.box.active = true;
        rect.opacity = 0;
        rect.position.y = 80;
        const tweens = UiCanvas.of(this.box)?.tweens;
        void tweens?.to(rect, { opacity: 1 }, 0.2);
        await tweens?.to(rect, { position: { y: 110 } }, 0.35, "back");
        if (mine !== this.shown) return;
        await tweens?.to(rect, { opacity: 0 }, 0.3, "easeIn", seconds);
        if (mine === this.shown) this.box.active = false;
    }

    clear(): void {
        this.shown++;
        this.box.active = false;
    }
}
