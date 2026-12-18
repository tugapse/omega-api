import { Camera } from "omega-game-engine";
import type { GolfGame } from "../gameplay/GolfGame";
import { downhill } from "../rules/surfaces";
import { element } from "./Dom";

/** Seconds the line of a flight takes to fade. */
const FADE = 2;
/** The slope (rise per metre) drawn as the steepest. */
const STEEP = 0.03;

/** Draws over the picture: the flight of the ball, and how the green falls around it. */
export class CourseOverlay {
    private readonly canvas: HTMLCanvasElement;
    private readonly pen: CanvasRenderingContext2D;
    private fade = 0;

    constructor(parent: HTMLElement, private readonly game: GolfGame) {
        this.canvas = element("canvas", { class: "overlay", parent });
        this.pen = this.canvas.getContext("2d")!;
    }

    draw(dt: number): void {
        const { stage } = this.game;
        this.fade = stage === "flight" ? 1 : Math.max(0, this.fade - dt / FADE);
        const scale = this.resize();
        this.pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
        if (this.fade) this.drawFlight(scale);
        if (stage === "aim" && this.game.stance.club === "putter") this.drawSlopes(scale);
    }

    private resize(): number {
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.round(this.canvas.clientWidth * scale), height = Math.round(this.canvas.clientHeight * scale);
        if (this.canvas.width !== width) this.canvas.width = width;
        if (this.canvas.height !== height) this.canvas.height = height;
        return scale;
    }

    /** Where a point of the world is on the canvas, or null behind the camera. */
    private project(point: number[]): [number, number] | null {
        const camera = Camera.mainCamera!, view = camera.viewMatrix;
        const depth = -(view[2] * point[0] + view[6] * point[1] + view[10] * point[2] + view[14]);
        if (depth < 0.05) return null;
        const [x, y] = camera.worldToScreenPosition(point as [number, number, number], this.canvas.width, this.canvas.height);
        return [x, y];
    }

    private drawFlight(scale: number): void {
        const { pen } = this, { ball } = this.game.parts;
        const points = ball.state.phase === "flying" ? [...ball.trail, ball.state.pos] : ball.trail;
        pen.lineCap = pen.lineJoin = "round";
        pen.lineWidth = 3 * scale;
        pen.strokeStyle = `rgba(255, 255, 255, ${0.75 * this.fade})`;
        pen.shadowColor = `rgba(45, 226, 255, ${this.fade})`;
        pen.shadowBlur = 8;
        pen.beginPath();
        let drawing = false;
        for (const point of points) {
            const at = this.project(point);
            if (at && drawing) pen.lineTo(...at);
            else if (at) pen.moveTo(...at);
            drawing = !!at;
        }
        pen.stroke();
        pen.shadowBlur = 0;
    }

    /** Dashes that run downhill: faster and warmer where it is steeper. */
    private drawSlopes(scale: number): void {
        const { ball } = this.game.parts, { ground } = this.game.target.field;
        const range = Math.min(14, this.game.metresLeft + 5), step = range > 8 ? 1 : 0.7;
        const time = performance.now() / 1000;
        this.pen.lineCap = "round";
        this.pen.lineWidth = 3 * scale;
        const first = (center: number) => Math.ceil((center - range) / step) * step;
        for (let z = first(ball.spot.z); z <= ball.spot.z + range; z += step) {
            for (let x = first(ball.spot.x); x <= ball.spot.x + range; x += step) {
                if (Math.hypot(x - ball.spot.x, z - ball.spot.z) > range || ground.surface(x, z) !== "green") continue;
                const fall = downhill(ground, x, z), k = Math.min(1, fall.slope / STEEP);
                const phase = (((time * (0.4 + k) + x * 0.37 + z * 0.61) % 1) + 1) % 1, along = (phase - 0.5) * step * 0.8;
                const on = (far: number) => {
                    const px = x + fall.x * (along + far), pz = z + fall.z * (along + far);
                    return this.project([px, ground.height(px, pz) + 0.02, pz]);
                };
                const from = on(0), to = on(0.18 + 0.25 * k);
                if (!from || !to) continue;
                this.pen.strokeStyle = `hsla(${Math.round(60 - 70 * k)}, 100%, ${Math.round(96 - 34 * k)}%, ${Math.sin(phase * Math.PI).toFixed(2)})`;
                this.pen.beginPath();
                this.pen.moveTo(...from);
                this.pen.lineTo(...to);
                this.pen.stroke();
            }
        }
    }
}
