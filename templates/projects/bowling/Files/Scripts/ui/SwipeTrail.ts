import type { PlayerControls, Swipe } from "../gameplay/PlayerControls";
import { swipeTurn, THROW } from "../rules/swipe";
import { element } from "./Dom";

/** How long the trail takes to fade once the finger lifts. ms. */
const FADE = 500;
/** From a slow throw to the fastest. */
const COLORS = [[45, 226, 255], [255, 138, 31], [255, 62, 165]];

/** The line behind the finger, coloured by the speed it would throw at. */
export class SwipeTrail {
    private readonly canvas: HTMLCanvasElement;
    private readonly pen: CanvasRenderingContext2D;
    private empty = true;

    constructor(parent: HTMLElement, private readonly controls: PlayerControls) {
        this.canvas = element("canvas", { class: "trail", parent });
        this.pen = this.canvas.getContext("2d")!;
    }

    draw(visible: boolean): void {
        const swipe = visible ? this.controls.lastSwipe : null;
        const age = swipe && !this.controls.isHeld(swipe) ? performance.now() - swipe.times[swipe.times.length - 1] : 0;
        const shown = !!swipe && swipe.mode === "throw" && age < FADE;
        if (!shown && this.empty) return;
        const scale = this.resize();
        this.pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.empty = !shown;
        if (!shown) return;
        const strength = this.line(swipe, scale, 1 - age / FADE);
        if (!age) this.label(swipe, scale, strength);
    }

    private resize(): number {
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.round(this.canvas.clientWidth * scale), height = Math.round(this.canvas.clientHeight * scale);
        if (this.canvas.width !== width) this.canvas.width = width;
        if (this.canvas.height !== height) this.canvas.height = height;
        return scale;
    }

    private line(swipe: Swipe, scale: number, alpha: number): number {
        const { pen } = this;
        let strength = 0;
        pen.lineCap = "round";
        for (let i = 1; i < swipe.path.length; i++) {
            strength = this.strengthAt(swipe, i);
            const a = swipe.path[i - 1], b = swipe.path[i];
            pen.strokeStyle = `rgba(${this.color(strength)}, ${0.75 * alpha})`;
            pen.lineWidth = (5 + 6 * strength) * scale;
            pen.beginPath();
            pen.moveTo(a.x * scale, a.y * scale);
            pen.lineTo(b.x * scale, b.y * scale);
            pen.stroke();
        }
        return strength;
    }

    /** The speed and spin it would throw with, over the finger. */
    private label(swipe: Swipe, scale: number, strength: number): void {
        const last = swipe.path[swipe.path.length - 1];
        const turn = swipeTurn(swipe.path);
        const spin = Math.abs(turn) < THROW.spinDeadZoneDeg ? "" : turn < 0 ? "  ↶ spin" : "  ↷ spin";
        const speed = THROW.minSpeed + strength * (THROW.maxSpeed - THROW.minSpeed);
        this.pen.font = `700 ${14 * scale}px system-ui, sans-serif`;
        this.pen.textAlign = "center";
        this.pen.fillStyle = `rgb(${this.color(strength)})`;
        this.pen.fillText(`${Math.round(speed * 3.6)} km/h${spin}`, last.x * scale, (last.y - 34) * scale);
    }

    /** How fast the finger went at a point, on the throw's scale: 0 to 1. */
    private strengthAt({ path, times }: Swipe, i: number): number {
        let from = i;
        while (from > 0 && times[i] - times[from - 1] < 80) from--;
        const seconds = (times[i] - times[from]) / 1000;
        if (seconds <= 0) return 0;
        const screens = Math.max(0, path[from].y - path[i].y) / seconds / Math.max(1, this.canvas.clientHeight);
        return Math.min(1, Math.max(0, (3 + 1.6 * screens - THROW.minSpeed) / (THROW.maxSpeed - THROW.minSpeed)));
    }

    private color(strength: number): string {
        const x = Math.min(1.999, strength * 2), i = Math.floor(x);
        return COLORS[i].map((c, n) => Math.round(c + (COLORS[i + 1][n] - c) * (x - i))).join(", ");
    }
}
