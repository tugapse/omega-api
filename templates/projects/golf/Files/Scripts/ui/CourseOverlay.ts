import { Camera, UiElement, UiNode, UiPainter } from "omega-game-engine";
import type { GolfGame } from "../gameplay/GolfGame";
import { downhill, Spot } from "../rules/surfaces";
import { Ink, Pen, Point } from "./Pen";

/** Seconds the line of a flight takes to fade. */
const FADE = 2;
/** The slope (rise per metre) drawn as the steepest. */
const STEEP = 0.03;
/** The mark over a ball that waits, in units: its size, and how far above the ball it is. */
const MARK = 5, MARK_ABOVE = 16;
/** The dashes of a flat green and of a steep one. */
const FLAT: Ink = [1, 1, 0.92, 1], STEEPEST: Ink = [1, 0.24, 0.36, 1];

/** Draws over the picture: the flight of the ball, the balls that wait, and how the green falls. It fills its canvas. */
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
        if (stage !== "intro") this.drawWaiting(node);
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

    /** A mark over each ball of the others: from far away the ball itself is too small to see. */
    private drawWaiting(node: UiNode): void {
        const { match, parts, target } = this._game;
        for (const { player, spot } of match.waiting) {
            const at = this.project([spot.x, target.field.ground.height(spot.x, spot.z), spot.z], node);
            const [red, green, blue] = parts.colors.of(player);
            if (at) this._pen.dot([at[0], at[1] - MARK_ABOVE], MARK, [red, green, blue, 1], 1.5);
        }
    }

    /** The way of the ball: a white line with a glow around it. */
    private drawFlight(node: UiNode): void {
        const { trail, state } = this._game.parts.ball;
        const flight = state.phase === "flying" ? [...trail, state.pos] : trail;
        const points = flight.map((point) => this.project(point, node));
        this._pen.path(points, 8, [0.18, 0.89, 1, 0.25 * this._fade]);
        this._pen.path(points, 3, [1, 1, 1, 0.8 * this._fade]);
    }

    /** Dashes that run downhill, all over the green around the ball. */
    private drawSlopes(node: UiNode): void {
        const { x: ballX, z: ballZ } = this._game.parts.ball.spot;
        const reach = Math.min(14, this._game.metresLeft + 5), gap = reach > 8 ? 1 : 0.7;
        // On a grid of the course, not of the ball: the dashes do not move with it.
        const firstX = Math.ceil((ballX - reach) / gap) * gap, firstZ = Math.ceil((ballZ - reach) / gap) * gap;
        for (let z = firstZ; z <= ballZ + reach; z += gap) {
            for (let x = firstX; x <= ballX + reach; x += gap) {
                if (Math.hypot(x - ballX, z - ballZ) <= reach) this.drawSlope({ x, z }, gap, node);
            }
        }
    }

    /** One dash: faster, longer and warmer where the green is steeper. */
    private drawSlope({ x, z }: Spot, gap: number, node: UiNode): void {
        const { ground } = this._game.target.field;
        if (ground.surface(x, z) !== "green") return;
        const fall = downhill(ground, x, z), steepness = Math.min(1, fall.slope / STEEP);

        // It runs from one side of its square to the other, over and over. The others run at other times.
        const seconds = performance.now() / 1000, offset = x * 0.37 + z * 0.61;
        const progress = fraction(seconds * (0.4 + steepness) + offset);
        const start = (progress - 0.5) * gap * 0.8, length = 0.18 + 0.25 * steepness;
        const onGreen = (metres: number): Point | null => {
            const at = { x: x + fall.x * metres, z: z + fall.z * metres };
            return this.project([at.x, ground.height(at.x, at.z) + 0.02, at.z], node);
        };
        const from = onGreen(start), to = onGreen(start + length);
        if (!from || !to) return;

        const [red, green, blue] = FLAT.map((value, i) => value + (STEEPEST[i] - value) * steepness);
        // It comes and goes at the ends of its way.
        const alpha = Math.sin(progress * Math.PI);
        this._pen.line(from, to, 3, [red, green, blue, alpha], true);
    }
}

/** What is after the point: 0.25 of 3.25, and 0.75 of -3.25. */
function fraction(value: number): number {
    return value - Math.floor(value);
}
