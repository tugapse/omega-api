import { Car, driftAngle } from "../rules/car";
import { DriftScore, pending } from "../rules/driftScore";
import { element, write } from "./Dom";

/** Seconds that what a chain of drifts gave stays on the screen. */
const POP = 1.4;

/** The points of the drift while it lasts, then what they came to. */
export class DriftMeter {
    private readonly root: HTMLElement;
    private readonly multiplier: HTMLElement;
    private readonly points: HTMLElement;
    private readonly angle: HTMLElement;
    private left = 0;

    constructor(parent: HTMLElement) {
        this.root = element("div", { class: "drift display", text: "Drift ", parent });
        this.multiplier = element("span", { parent: this.root });
        this.points = element("b", { parent: this.root });
        this.angle = element("small", { parent: this.root });
        this.root.hidden = true;
    }

    /** Shows what became of a chain. */
    pop(text: string): void {
        this.left = POP;
        this.fill("", text, "");
    }

    clear(): void {
        this.left = 0;
        this.root.hidden = true;
    }

    refresh(score: DriftScore, car: Car, dt: number): void {
        this.left = Math.max(0, this.left - dt);
        this.root.hidden = !score.chain && !this.left;
        if (!score.chain) return;
        const degrees = Math.round((Math.abs(driftAngle(car)) * 180) / Math.PI);
        this.fill(score.mult > 1 ? `×${score.mult}` : "", String(pending(score)), score.sliding ? `${degrees}°` : "");
    }

    private fill(multiplier: string, points: string, angle: string): void {
        write(this.multiplier, multiplier);
        write(this.points, points);
        write(this.angle, angle);
    }
}
