import { Camera, UiElement, UiNode, UiPainter } from "omega-game-engine";
import type { GolfGame } from "../gameplay/GolfGame";
import { downhill } from "../rules/surfaces";
import { Ink, Pen, Point } from "./Pen";

/** Seconds the line of a flight takes to fade. */
const FADE = 2;
/** The slope (rise per metre) drawn as the steepest. */
const STEEP = 0.03;
/** The dashes of a flat green and of a steep one. */
const FLAT: Ink = [1, 1, 0.92, 1], STEEPEST: Ink = [1, 0.24, 0.36, 1];

/** Draws over the picture: the flight of the ball, and how the green falls around it. It fills its canvas. */
export class CourseOverlay extends UiElement {
    private readonly _pen = new Pen();
    private _fade = 0;

    constructor(private readonly _game: GolfGame) {
        super();
    }

    override get savedFields(): readonly string[] {
        return [];
    }

    override update(dt: number): void {
        this._fade = this._game.stage === "flight" ? 1 : Math.max(0, this._fade - dt / FADE);
    }

    override paint(painter: UiPainter, node: UiNode): void {
        const { stage, stance } = this._game;
        if (stage === "menu" || !Camera.mainCamera) return;
        this._pen.use(painter, node);
        if (this._fade) this.drawFlight(node);
        if (stage === "aim" && stance.club === "putter") this.drawSlopes(node);
    }

    /** Where a point of the world is on the element, or null behind the camera. */
    private project(point: number[], { width, height }: UiNode): Point | null {
        const camera = Camera.mainCamera!, view = camera.viewMatrix;
        const depth = -(view[2] * point[0] + view[6] * point[1] + view[10] * point[2] + view[14]);
        if (depth < 0.05) return null;
        const [x, y] = camera.worldToScreenPosition(point as [number, number, number], width, height);
        return [x, y];
    }

    private drawFlight(node: UiNode): void {
        const { ball } = this._game.parts;
        const points = (ball.state.phase === "flying" ? [...ball.trail, ball.state.pos] : ball.trail).map((point) => this.project(point, node));
        for (const [width, color] of [[8, [0.18, 0.89, 1, 0.25 * this._fade]], [3, [1, 1, 1, 0.8 * this._fade]]] as [number, Ink][]) {
            for (let i = 1; i < points.length; i++) {
                const from = points[i - 1], to = points[i];
                if (from && to) this._pen.line(from, to, width, color);
            }
        }
    }

    /** Dashes that run downhill: faster and warmer where it is steeper. */
    private drawSlopes(node: UiNode): void {
        const { ball } = this._game.parts, { ground } = this._game.target.field;
        const range = Math.min(14, this._game.metresLeft + 5), step = range > 8 ? 1 : 0.7;
        const time = performance.now() / 1000;
        const first = (center: number) => Math.ceil((center - range) / step) * step;
        for (let z = first(ball.spot.z); z <= ball.spot.z + range; z += step) {
            for (let x = first(ball.spot.x); x <= ball.spot.x + range; x += step) {
                if (Math.hypot(x - ball.spot.x, z - ball.spot.z) > range || ground.surface(x, z) !== "green") continue;
                const fall = downhill(ground, x, z), k = Math.min(1, fall.slope / STEEP);
                const phase = (((time * (0.4 + k) + x * 0.37 + z * 0.61) % 1) + 1) % 1, along = (phase - 0.5) * step * 0.8;
                const on = (far: number) => {
                    const px = x + fall.x * (along + far), pz = z + fall.z * (along + far);
                    return this.project([px, ground.height(px, pz) + 0.02, pz], node);
                };
                const from = on(0), to = on(0.18 + 0.25 * k), mix = (i: number) => FLAT[i] + (STEEPEST[i] - FLAT[i]) * k;
                if (from && to) this._pen.line(from, to, 3, [mix(0), mix(1), mix(2), Math.sin(phase * Math.PI)], true);
            }
        }
    }
}
