import { SceneEntity, Texture, UiElement, UiNode, UiPainter, UiPanel } from "omega-game-engine";
import type { GolfGame } from "../gameplay/GolfGame";
import { RINGS } from "../rules/rings";
import { Spot } from "../rules/surfaces";
import { paintCourse } from "./courseTexture";
import { Looks } from "./Looks";
import { MapView } from "./MapView";
import { Ink, Pen, Point } from "./Pen";
import { UiKit } from "./UiKit";

/** Nearer to the flag than this the map shows only the way to it. Metres. */
const NEAR = 70;
/** What is seen around the hole, and around the last metres. */
const MARGIN = 34, NEAR_MARGIN = 0.35;
const WHITE: Ink = [1, 1, 1, 1], BLUE: Ink = [0.09, 0.41, 1, 1], GOLD: Ink = [1, 0.76, 0.12, 1];
const CYAN: Ink = [0.18, 0.89, 1, 1], PINK: Ink = [1, 0.24, 0.65, 1], YELLOW: Ink = [1, 0.82, 0.25, 1];

/** The hole from above, with the flag up: the ball, where it is aimed, and where each marked power of the bar sends it. */
export class MiniMap {
    private readonly root: SceneEntity;

    constructor(kit: UiKit, parent: SceneEntity, game: GolfGame) {
        const frame = Object.assign(new UiPanel(), {
            color: Looks.color("#d6f0be", 0.42), radius: 8, border: 2, borderColor: Looks.color(Looks.INK.white, 0.8), blocksPointer: false,
        });
        this.root = kit.add(parent, "Minimap", (rect) => rect.anchorTo("top-right"), frame);
        kit.add(this.root, "Course", (rect) => rect.anchorTo("stretch", 2), new MapDrawing(game));
    }

    set visible(visible: boolean) {
        this.root.active = visible;
    }

    /** Takes the room between the numbers above and the buttons below. */
    arrange(width: number, height: number, narrow: boolean): void {
        const rect = UiKit.rectOf(this.root), top = narrow ? 112 : 50, buttons = 76;
        const tallest = narrow ? 250 : 430;
        rect.position = { x: -14, y: top };
        rect.size = { x: clamp(width * 0.24, 92, 250), y: clamp(height - top - buttons, 80, tallest) };
    }
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

/** What is on the map. */
class MapDrawing extends UiElement {
    override get savedFields(): readonly string[] {
        return [];
    }

    private readonly _pen = new Pen();
    private readonly _arrow = Pen.polygon([[0, -0.9], [0.62, 0.8], [0, 0.4], [-0.62, 0.8]], CYAN);
    private readonly _pennant = Pen.polygon([[-0.9, -0.7], [0.9, 0], [-0.9, 0.7]], [1, 0.18, 0.27, 1]);
    private _course: Texture | null = null;
    private _view!: MapView;
    /** What the course was painted for. */
    private _painted = "";
    /** Units per pixel of the painted course. */
    private _unit = 1;

    constructor(private readonly _game: GolfGame) {
        super();
    }

    override destroy(): void {
        for (const texture of [this._course, this._arrow, this._pennant]) texture?.destroy();
        this._course = null;
        super.destroy();
    }

    override paint(painter: UiPainter, node: UiNode): void {
        const { stage, target, parts } = this._game;
        if (!target || stage === "menu" || node.width < 8 || node.height < 8) return;
        this.prepare(node, painter.pixels);
        // A long line stops at the edge of the map.
        const inside = { ...node, clip: painter.within(node, 0) }, pen = this._pen.use(painter, inside);
        painter.use(inside);
        painter.image(this._course!.glTexture!, { x: 0, y: 0, width: node.width, height: node.height, color: WHITE, radius: 6 });
        for (const spot of parts.hole.targets) this.drawTarget(pen, spot);
        if (stage === "aim" || stage === "swing") this.drawAim(pen);
        if (parts.hole.flag) this.drawFlag(pen, this.toMap(target.field.cup));
        this.drawWaiting(pen);
        this.drawBall(pen);
    }

    /** Picks what to show, and paints the course when that changed. */
    private prepare(node: UiNode, pixels: number): void {
        const width = Math.round(node.width * pixels), height = Math.round(node.height * pixels);
        const size = `${width}x${height}`;
        // The view stays put while the ball moves.
        const moving = ["swing", "flight", "result"].includes(this._game.stage);
        if (moving && this._course && this._painted.startsWith(size)) return;

        const { x, z } = this._game.parts.ball.spot;
        const near = this.isNearFlag;
        const wanted = near ? `${size} ${x.toFixed(2)} ${z.toFixed(2)}` : `${size} hole`;
        if (wanted === this._painted) return;
        this._painted = wanted;
        this._unit = node.width / width;
        this._view = near ? this.viewOfLastMetres(width, height) : this.viewOfHole(width, height);
        this._course?.destroy();
        this._course = paintCourse(this._game.target.field, this._view);
    }

    private get isNearFlag(): boolean {
        const isRange = this._game.parts.hole.targets.length > 0;
        return !isRange && this._game.metresLeft < NEAR;
    }

    /** The ball and the flag, close. */
    private viewOfLastMetres(width: number, height: number): MapView {
        const { parts, target, metresLeft } = this._game, { cup } = target.field;
        const margin = Math.max(4, metresLeft * NEAR_MARGIN);
        return MapView.around([parts.ball.spot, cup], cup, margin, width, height);
    }

    /** All of the hole, from the tee to the flag, or to the last target of the range. */
    private viewOfHole(width: number, height: number): MapView {
        const { parts, target } = this._game, { tee, targets } = parts.hole;
        const goal = targets.length ? targets[targets.length - 1] : target.field.cup;
        return MapView.around([tee, ...target.fairway, ...targets, goal], goal, MARGIN, width, height);
    }

    private toMap(spot: Spot): Point {
        const [x, y] = this._view.toMap(spot);
        return [x * this._unit, y * this._unit];
    }

    private drawAim(pen: Pen): void {
        const { stance, parts } = this._game;
        const points = [parts.ball.spot, ...stance.reach].map((spot) => this.toMap(spot));
        // A blue line with a white edge, and a dot at each marked power but the last.
        pen.path(points, 5, [1, 1, 1, 0.8]);
        pen.path(points, 3, BLUE);
        for (const at of points.slice(1, -1)) pen.dot(at, 2.8, WHITE, 0.8);
        pen.diamond(this.toMap(parts.marker.spot), 7, GOLD);
    }

    /** The ball: an arrow along the aim, or a dot on its way. */
    private drawBall(pen: Pen): void {
        const { stage, stance, parts } = this._game, at = this.toMap(parts.ball.spot);
        if (stage === "aim" || stage === "swing") pen.shape(this._arrow, at, 22, this._view.angle(stance.aim));
        else pen.dot(at, 3.5, WHITE, 1);
    }

    /** The balls of the others, in their colours. */
    private drawWaiting(pen: Pen): void {
        const { match, parts } = this._game;
        for (const { player, spot } of match.waiting) {
            const [red, green, blue] = parts.colors.of(player);
            pen.dot(this.toMap(spot), 3.5, [red, green, blue, 1], 1);
        }
    }

    private drawFlag(pen: Pen, cup: Point): void {
        const [x, y] = cup, top = y - 26;
        pen.dot(cup, 2.5, [0.13, 0.13, 0.13, 1]);
        pen.line(cup, [x, top], 2, WHITE);
        pen.shape(this._pennant, [x + 8, top + 6], 17);
    }

    private drawTarget(pen: Pen, target: Spot): void {
        const at = this.toMap(target), unitsPerMetre = this._view.scale * this._unit;
        const colors = [CYAN, YELLOW, PINK];
        // From the widest ring to the smallest, each over the one before.
        [...RINGS].reverse().forEach(({ radius }, i) => {
            const smallest = (colors.length - i) * 1.5;
            pen.dot(at, Math.max(smallest, radius * unitsPerMetre), colors[i], 1);
        });
    }
}
