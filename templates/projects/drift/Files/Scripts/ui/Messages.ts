import { SceneEntity, UiPanel, UiText } from "omega-game-engine";
import { Race } from "../rules/Race";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** The start lights at the top, and a few words in the middle of the screen for a moment. */
export class Messages {
    private readonly lights: SceneEntity;
    private readonly lamps: UiPanel[] = [];
    private readonly flashBox: SceneEntity;
    private readonly flashText: UiText;
    private readonly flashSmall: UiText;
    private left = 0;
    private next: { wait: number; text: string } | null = null;

    constructor(kit: UiKit, parent: SceneEntity) {
        const ink = Looks.INK;
        this.lights = kit.stack(parent, "Start lights", { direction: "row", gap: 12, padding: { left: 14, top: 10, right: 14, bottom: 10 } }, (rect) => {
            fit(rect);
            rect.anchorTo("top", { x: 0, y: 14 });
        }, Object.assign(new UiPanel(), Looks.glass(24)));
        for (let i = 0; i < Race.LIGHT_COUNT; i++) {
            const lamp = Object.assign(new UiPanel(), { radius: 14, color: Looks.color("#2a2438"), border: 1, borderColor: Looks.color(ink.line) });
            kit.add(this.lights, `Lamp ${i + 1}`, (rect) => { rect.size = { x: 28, y: 28 }; }, lamp);
            this.lamps.push(lamp);
        }
        this.flashBox = kit.stack(parent, "Flash", { direction: "row", gap: 10, align: "end" }, (rect) => {
            fit(rect);
            rect.anchorTo("center", { x: 0, y: -60 });
        });
        this.flashText = UiKit.textOf(kit.text(this.flashBox, "", Looks.display(40, ink.fg, Looks.glow(ink.cyan, 0.8))));
        this.flashSmall = UiKit.textOf(kit.text(this.flashBox, "", Looks.display(20, ink.cyan, Looks.LIFTED)));
        this.clear();
    }

    clear(): void {
        this.left = 0;
        this.next = null;
        this.lights.active = false;
        this.flashBox.active = false;
    }

    /** Shows words like "Lap 0:31.20 −0.40" for some seconds. */
    flash(text: string, small = "", seconds = 2.2): void {
        this.flashText.text = text;
        this.flashSmall.text = small;
        this.flashBox.active = true;
        this.left = seconds;
    }

    /** Shows something once what is there has gone. */
    then(text: string): void {
        this.next = { wait: this.left, text };
    }

    refresh(race: Race, dt: number): void {
        const ink = Looks.INK, lights = race.lights;
        this.lights.active = race.isHeld || lights.green;
        this.lamps.forEach((lamp, i) => {
            const on = lights.green ? ink.teal : i < lights.red ? "#ff2d55" : "";
            lamp.color = on ? Looks.color(on) : Looks.color("#2a2438");
        });
        if (this.left > 0) {
            this.left -= dt;
            if (this.left <= 0) this.flashBox.active = false;
        }
        if (!this.next) return;
        this.next.wait -= dt;
        if (this.next.wait > 0) return;
        const text = this.next.text;
        this.next = null;
        this.flash(text, "", 1.6);
    }
}
