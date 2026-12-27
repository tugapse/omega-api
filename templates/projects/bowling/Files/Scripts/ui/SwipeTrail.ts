import { ClassMetadata, ClassType, Color, UiCanvas, UiElement, UiPainter, UiRect, UiText } from "omega-game-engine";
import { partsIn } from "../core/parts";
import { BowlingGame } from "../gameplay/BowlingGame";
import { PlayerControls, Swipe } from "../gameplay/PlayerControls";
import { Point, swipeStrength, swipeTurn, THROW } from "../rules/swipe";

/** How long the trail takes to fade once the finger lifts. Milliseconds. */
const FADE = 500;
/** How far over the finger the speed is written. */
const LABEL_ABOVE = 24;

/**
 * Draws the line behind the finger, coloured by the speed it would throw at.
 * The text under this entity follows the finger with that speed. It fills its canvas.
 */
export class SwipeTrail extends UiElement {
    static metadata: ClassMetadata = {
        name: "SwipeTrail", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "Draws the swipe that throws the ball.",
    };

    slow = new Color(0.176, 0.886, 1);
    medium = new Color(1, 0.541, 0.122);
    fast = new Color(1, 0.243, 0.647);

    override get savedFields(): readonly string[] {
        return ["slow", "medium", "fast"];
    }

    /** Only in the game: in the editor there is no swipe to follow. */
    override get updatesOutsideGame(): boolean {
        return false;
    }

    override update(): void {
        const swipe = this.swipe, [label] = partsIn(this.parent, UiText);
        const isHeld = !!swipe && this.controls.isHeld(swipe);
        label.parent.active = isHeld;
        if (isHeld) this.moveLabel(label, swipe);
    }

    override paint(painter: UiPainter): void {
        // In the editor there is no game to draw.
        const swipe = this.parent.scene?.isRunning ? this.swipe : null;
        if (!swipe) return;
        const alpha = 0.75 * (1 - this.age(swipe) / FADE);
        for (let i = 1; i < swipe.path.length; i++) {
            const strength = this.strengthAt(swipe, i), { r, g, b } = this.colorOf(strength);
            this.line(painter, swipe.path[i - 1], swipe.path[i], 5 + 6 * strength, [r, g, b, alpha]);
        }
    }

    /** A line is a thin box that is turned. */
    private line(painter: UiPainter, from: Point, to: Point, thickness: number, color: [number, number, number, number]): void {
        const { unit } = this, across = (to.x - from.x) * unit, down = (to.y - from.y) * unit;
        const width = Math.hypot(across, down) + thickness;
        const x = ((from.x + to.x) * unit - width) / 2, y = ((from.y + to.y) * unit - thickness) / 2;
        painter.box({ x, y, width, height: thickness, radius: thickness / 2, color }, (-Math.atan2(down, across) * 180) / Math.PI);
    }

    /** The speed and the spin it would throw with. */
    private moveLabel(label: UiText, swipe: Swipe): void {
        const last = swipe.path.length - 1, strength = this.strengthAt(swipe, last), turn = swipeTurn(swipe.path);
        const speed = THROW.minSpeed + strength * (THROW.maxSpeed - THROW.minSpeed);
        let spin = "";
        if (Math.abs(turn) >= THROW.spinDeadZoneDeg) spin = turn < 0 ? "  ↶ spin" : "  ↷ spin";
        label.text = `${Math.round(speed * 3.6)} km/h${spin}`;
        label.color = this.colorOf(strength);

        const { x, y } = swipe.path[last];
        label.parent.getBehaviour(UiRect)!.position = { x: x * this.unit, y: y * this.unit - LABEL_ABOVE };
    }

    /** The swipe to draw: one that throws, while it is held and until it faded. */
    private get swipe(): Swipe | null {
        const { stage, player } = this.scene.findBehaviour(BowlingGame)!, swipe = this.controls.lastSwipe;
        if (!swipe || swipe.mode !== "throw" || player.cpu || (stage !== "aim" && stage !== "approach")) return null;
        return this.age(swipe) < FADE ? swipe : null;
    }

    /** How long ago the finger lifted. */
    private age(swipe: Swipe): number {
        return this.controls.isHeld(swipe) ? 0 : performance.now() - swipe.times[swipe.times.length - 1];
    }

    private strengthAt({ path, times }: Swipe, point: number): number {
        return swipeStrength(path, times, point, this.controls.screen.height);
    }

    /** From the slow colour to the medium one, and from there to the fast one. */
    private colorOf(strength: number): Color {
        const [from, to] = strength < 0.5 ? [this.slow, this.medium] : [this.medium, this.fast];
        const part = strength < 0.5 ? strength * 2 : strength * 2 - 1, mix = (a: number, b: number) => a + (b - a) * part;
        return new Color(mix(from.r, to.r), mix(from.g, to.g), mix(from.b, to.b));
    }

    /** Units of the canvas in a pixel of the screen. */
    private get unit(): number {
        return (UiCanvas.of(this.parent)?.width ?? 0) / this.controls.screen.width;
    }

    private get controls(): PlayerControls {
        return this.scene.findBehaviour(PlayerControls)!;
    }

    private get scene() {
        return this.parent.scene;
    }
}
