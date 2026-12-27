import { ClassMetadata, ClassType, Color, Signal, UiControl, UiNode } from "omega-game-engine";

/** Tells where the finger on this element is, also once it slid off it, and when it is lifted. */
export class SteerZone extends UiControl {
    static metadata: ClassMetadata = {
        name: "SteerZone", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Tells where the finger on this element is.",
    };

    /** The finger, from the left of the element; null: lifted. */
    readonly _onTouch = new Signal<number | null>();

    override hoverShade = new Color(1, 1, 1, 0);
    override pressedShade = new Color(1, 1, 1, 0);

    override get savedFields(): readonly string[] {
        return UiControl.CONTROL_FIELDS;
    }

    override pointerDown(_node: UiNode, x: number): void {
        this._onTouch.emit(x);
    }

    override pointerMove(_node: UiNode, x: number): void {
        this._onTouch.emit(x);
    }

    override pointerUp(): void {
        this._onTouch.emit(null);
    }
}
