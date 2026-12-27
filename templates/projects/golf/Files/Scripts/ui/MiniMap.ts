import { ClassMetadata, ClassType, range, ScriptBehaviour, tooltip, UiCanvas, UiRect, unit } from "omega-game-engine";

/** On a screen narrower than this the map is under two columns of numbers. */
const NARROW = 640, NARROW_TOP = 112, NARROW_TALLEST = 250;

/** The frame of the map. It takes the room between the numbers above and the buttons below. */
export class MiniMap extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "MiniMap", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "Fits the map to the screen.",
    };

    @tooltip("The part of the screen's width it takes.")
    @range(0.1, 0.5, 0.01)
    share = 0.24;

    @unit("px") narrowest = 92;
    @unit("px") widest = 250;
    @unit("px") tallest = 430;

    @tooltip("The room for the numbers above it.")
    @unit("px")
    above = 50;

    @tooltip("The room for the buttons below it.")
    @unit("px")
    below = 76;

    set visible(visible: boolean) {
        this.parent.active = visible;
    }

    override update(): void {
        const canvas = UiCanvas.of(this.parent);
        if (!canvas?.width) return;
        const isNarrow = canvas.width < NARROW, top = isNarrow ? NARROW_TOP : this.above;
        const tallest = isNarrow ? NARROW_TALLEST : this.tallest;
        const rect = this.parent.getBehaviour(UiRect)!;
        rect.position.y = top;
        rect.size = {
            x: clamp(canvas.width * this.share, this.narrowest, this.widest),
            y: clamp(canvas.height - top - this.below, 80, tallest),
        };
    }
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}
