import { SceneEntity, UiPanel, UiProgress, UiText } from "omega-game-engine";
import { CarState } from "../rules/CarState";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** The speedometer, in the bottom right corner: km/h, a bar, and the gear (D, N or R). */
export class SpeedDial {
    readonly root: SceneEntity;
    private readonly speed: UiText;
    private readonly gear: UiText;
    private readonly bar: UiProgress;

    constructor(kit: UiKit, parent: SceneEntity) {
        const ink = Looks.INK;
        const disc = Object.assign(new UiPanel(), Looks.glass(66), { border: 2 });
        this.root = kit.stack(parent, "Speed", { gap: 3 }, (rect) => {
            rect.size = { x: 132, y: 132 };
            rect.anchorTo("bottom-right", 16);
        }, disc);
        this.speed = UiKit.textOf(kit.text(this.root, "0", Looks.display(34, ink.fg, Looks.LIFTED)));
        kit.text(this.root, "km/h", Looks.body(11, ink.muted));
        this.bar = Object.assign(new UiProgress(), {
            value: 0, trackColor: Looks.color("#2a2438"), fillColor: Looks.color(ink.teal), radius: 3, inset: 0, smooth: 0.1,
        });
        kit.add(this.root, "Bar", (rect) => { rect.size = { x: 78, y: 6 }; }, this.bar);
        this.gear = UiKit.textOf(kit.text(this.root, "N", Looks.display(14, ink.gold), fit));
    }

    set visible(visible: boolean) {
        this.root.active = visible;
    }

    refresh(car: CarState): void {
        const ink = Looks.INK, kmh = Math.round(car.speed * 3.6), share = Math.min(1, car.speed / car.spec.topSpeed);
        this.speed.text = String(kmh);
        this.gear.text = car.reversing ? "R" : kmh < 2 && car.forwardSpeed < 0.5 ? "N" : "D";
        this.bar.value = share;
        this.bar.fillColor = Looks.color(share > 0.85 ? ink.pink : share > 0.5 ? ink.gold : ink.teal);
    }
}
