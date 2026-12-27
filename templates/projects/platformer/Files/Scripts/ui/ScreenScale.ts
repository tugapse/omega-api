import { ClassMetadata, ClassType, Resources, ScriptBehaviour, tooltip, UiCanvas, unit } from "omega-game-engine";

/** Makes a canvas grow with the height of the screen, but never too small to read. */
export class ScreenScale extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "ScreenScale", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Keeps this canvas easy to read on small and big screens.",
    };

    @tooltip("The height of the screen the canvas was drawn for.")
    @unit("px")
    height = 640;

    @tooltip("The canvas never gets smaller than this part of its size.")
    smallest = 0.85;

    @tooltip("The canvas never gets bigger than this many times its size.")
    biggest = 1.7;

    override update(): void {
        const screen = Resources.for().gl!.canvas as HTMLCanvasElement;
        const scale = Math.min(this.biggest, Math.max(this.smallest, screen.clientHeight / this.height));
        const canvas = this.parent.getBehaviour(UiCanvas)!;
        canvas.reference = { x: screen.clientWidth / scale, y: screen.clientHeight / scale };
    }
}
