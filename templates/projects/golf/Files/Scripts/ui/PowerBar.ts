import { QuadGradient, SceneEntity, UiElement, UiNode, UiPainter, UiText } from "omega-game-engine";
import type { GolfGame } from "../gameplay/GolfGame";
import { metres } from "../rules/outcome";
import { POWER_MARKS } from "../rules/powerMarks";
import { distance } from "../rules/surfaces";
import { Looks } from "./Looks";
import { Ink, Pen } from "./Pen";
import { fit, UiKit } from "./UiKit";

const WIDTH = 18, BORDER = 2;
/** Where the colours of the fill meet. */
const MIDDLE = 0.7;

/** How far back the club is, and how far each power sends the ball. Its marks are the ones on the map's line. */
export class PowerBar {
    private readonly root: SceneEntity;
    private readonly fill = new PowerFill();
    private readonly now: UiText;
    private readonly labels: UiText[];

    constructor(private readonly kit: UiKit, parent: SceneEntity, private readonly game: GolfGame) {
        const { gold, fg } = Looks.INK, track = Looks.glass(6, gold);
        track.border = BORDER;
        this.root = kit.add(parent, "Power", (rect) => {
            rect.anchorMin = { x: 0, y: 0.24 };
            rect.anchorMax = { x: 0, y: 0.66 };
            rect.pivot = { x: 0, y: 0.5 };
            rect.size = { x: WIDTH, y: 0 };
        }, track);
        kit.add(this.root, "Fill", (rect) => rect.anchorTo("stretch", BORDER), this.fill);
        this.labels = POWER_MARKS.map((power) => this.label(1, power, 8, Looks.body(12, fg, { weight: 700, align: "left", ...Looks.lifted })));
        this.now = this.label(0, 1, -26, Looks.display(16, gold, { align: "right", ...Looks.lifted }));
    }

    /** A text beside the bar, at the height of a power. */
    private label(side: 0 | 1, power: number, x: number, look: Partial<UiText>): UiText {
        return this.kit.text(this.root, "", look, (rect) => {
            fit(rect);
            rect.pivot = { x: 1 - side, y: 0.5 };
            rect.position.x = x;
            PowerBar.lift(rect, side, power);
        });
    }

    private static lift(rect: ReturnType<typeof UiKit.rectOf>, x: number, power: number): void {
        rect.anchorMin = { x, y: 1 - power };
        rect.anchorMax = { x, y: 1 - power };
    }

    set visible(visible: boolean) {
        this.root.active = visible;
        if (visible) this.refresh();
    }

    arrange(width: number): void {
        UiKit.rectOf(this.root).position.x = Math.max(78, width * 0.14);
    }

    /** With the club at rest the diamond waits at full power, as the marker on the course does. */
    refresh(): void {
        const { stance, parts } = this.game, { power, reach } = stance, ball = parts.ball.spot;
        this.labels.forEach((label, i) => { if (reach[i]) label.text = metres(distance(ball, reach[i])); });
        this.fill.power = power;
        PowerBar.lift(UiKit.rectOf(this.now.parent), 0, power ?? 1);
        this.now.text = power === null ? "" : metres(distance(ball, parts.marker.spot));
    }
}

/** The colours of the bar, its marks and the diamond. */
class PowerFill extends UiElement {
    power: number | null = null;
    private readonly _pen = new Pen();

    override get savedFields(): readonly string[] {
        return [];
    }

    override paint(painter: UiPainter, node: UiNode): void {
        const pen = this._pen.use(painter, node);
        this.paintFill(painter, node);
        for (const mark of POWER_MARKS) {
            if (mark < 1) pen.dot([node.width / 2, node.height * (1 - mark)], 3.5, [1, 1, 1, 1], 0.8);
        }
        pen.diamond([-18, node.height * (1 - (this.power ?? 1))], 8, inkOf(Looks.INK.gold));
    }

    /** Up to the power: cyan at the bottom, gold at `MIDDLE`, and pink at the top. */
    private paintFill(painter: UiPainter, { width, height }: UiNode): void {
        const { cyan, gold, pink } = Looks.INK, gradient = QuadGradient.Vertical;
        const full = height * (this.power ?? 0), lower = full * MIDDLE;
        // One unit under the other, so no line shows where they meet.
        if (full > 1) painter.box({ x: 0, y: height - lower - 1, width, height: lower + 1, color: inkOf(gold), color2: inkOf(cyan), gradient });
        painter.box({ x: 0, y: height - full, width, height: full - lower, color: inkOf(pink), color2: inkOf(gold), gradient });
    }
}

function inkOf(color: string): Ink {
    const { r, g, b, a } = Looks.color(color);
    return [r, g, b, a];
}
