import { SceneEntity, UiText } from "omega-game-engine";
import { CarState } from "../rules/CarState";
import { DriftScore } from "../rules/DriftScore";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** Seconds that what a chain of drifts came to stays on the screen. */
const POP_TIME = 1.4;

/** The points of the drift while it lasts, high in the middle, then what they came to. */
export class DriftMeter {
    readonly root: SceneEntity;
    private readonly title: UiText;
    private readonly points: UiText;
    private readonly angle: UiText;
    private left = 0;

    constructor(kit: UiKit, parent: SceneEntity) {
        const ink = Looks.INK;
        this.root = kit.stack(parent, "Drift", { gap: 0 }, (rect) => {
            fit(rect);
            rect.anchorTo("top", { x: 0, y: 96 });
        });
        this.title = UiKit.textOf(kit.text(this.root, "Drift", Looks.display(22, ink.orange, Looks.glow(ink.orange))));
        this.points = UiKit.textOf(kit.text(this.root, "", Looks.display(42, ink.fg, Looks.LIFTED)));
        this.angle = UiKit.textOf(kit.text(this.root, "", Looks.body(16, ink.fg, Looks.LIFTED)));
        this.root.active = false;
    }

    /** Shows what became of a chain: "+1234" or "Lost!". */
    pop(text: string): void {
        this.left = POP_TIME;
        this.fill("Drift", text, "");
        this.root.active = true;
    }

    clear(): void {
        this.left = 0;
        this.root.active = false;
    }

    refresh(score: DriftScore, car: CarState, dt: number): void {
        this.left = Math.max(0, this.left - dt);
        this.root.active = score.chain > 0 || this.left > 0;
        if (!score.chain) return;
        const degrees = Math.round((Math.abs(car.driftAngle) * 180) / Math.PI);
        const title = score.multiplier > 1 ? `Drift ×${score.multiplier}` : "Drift";
        this.fill(title, String(score.pending), score.sliding ? `${degrees}°` : "");
    }

    private fill(title: string, points: string, angle: string): void {
        this.title.text = title;
        this.points.text = points;
        this.angle.text = angle;
    }
}
