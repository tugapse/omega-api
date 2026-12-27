import { ClassMetadata, ClassType, Color, Signal, UiControl, UiNode } from "omega-game-engine";

/** Tells on which half of this element a finger is, also after it slid off it. */
export class SideZone extends UiControl {
    static metadata: ClassMetadata = {
        name: "SideZone", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Tells on which half of this element a finger is.",
    };

    /** -1 left, 1 right, 0 lifted. */
    readonly _onSide = new Signal<number>();

    override hoverShade = new Color(1, 1, 1, 0);
    override pressedShade = new Color(1, 1, 1, 0);

    override get savedFields(): readonly string[] {
        return UiControl.CONTROL_FIELDS;
    }

    override pointerDown(node: UiNode, x: number): void {
        this._onSide.emit(x < node.width / 2 ? -1 : 1);
    }

    override pointerMove(node: UiNode, x: number): void {
        this.pointerDown(node, x);
    }

    override pointerUp(): void {
        this._onSide.emit(0);
    }
}
