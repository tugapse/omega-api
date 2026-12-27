import { ClassMetadata, ClassType, Color, QuadGradient, UiElement, UiNode, UiPainter } from "omega-game-engine";
import { POWER_MARKS } from "../rules/powerMarks";
import { Ink, inkOf, Pen } from "./Pen";

/** Where the colours of the fill meet. */
const MIDDLE = 0.7;
const WHITE: Ink = [1, 1, 1, 1];

/** Draws the colours of the power bar, a dot at each mark and the diamond. */
export class PowerFill extends UiElement {
    static metadata: ClassMetadata = {
        name: "PowerFill", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "Draws how full the power bar is.",
    };

    weak = new Color(0.176, 0.886, 1);
    strong = new Color(1, 0.824, 0.247);
    full = new Color(1, 0.243, 0.647);

    private readonly _pen = new Pen();
    private _power: number | null = null;

    /** From 0 to 1, or nothing while the club is at rest. */
    set power(power: number | null) {
        this._power = power;
    }

    override get savedFields(): readonly string[] {
        return ["weak", "strong", "full"];
    }

    override paint(painter: UiPainter, node: UiNode): void {
        const pen = this._pen.use(painter, node);
        this.paintFill(painter, node);
        for (const mark of POWER_MARKS) {
            if (mark < 1) pen.dot([node.width / 2, node.height * (1 - mark)], 3.5, WHITE, 0.8);
        }
        pen.diamond([-18, node.height * (1 - (this._power ?? 1))], 8, inkOf(this.strong));
    }

    /** Up to the power: the weak colour at the bottom, the strong one at `MIDDLE`, and the full one at the top. */
    private paintFill(painter: UiPainter, { width, height }: UiNode): void {
        const weak = inkOf(this.weak), strong = inkOf(this.strong), full = inkOf(this.full), gradient = QuadGradient.Vertical;
        const filled = height * (this._power ?? 0), lower = filled * MIDDLE;
        // One unit under the other, so no line shows where they meet.
        if (filled > 1) painter.box({ x: 0, y: height - lower - 1, width, height: lower + 1, color: strong, color2: weak, gradient });
        painter.box({ x: 0, y: height - filled, width, height: filled - lower, color: full, color2: strong, gradient });
    }
}
