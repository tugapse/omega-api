import { ClassMetadata, ClassType, ScriptBehaviour, tooltip, UiCanvas, UiLayout, unit } from "omega-game-engine";

/** Turns a row into a column on a narrow screen, such as a phone held upright. */
export class NarrowColumn extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "NarrowColumn", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Turns this row into a column when the screen is narrow.",
    };

    @tooltip("Narrower than this, the row is a column.")
    @unit("px")
    below = 640;

    @tooltip("The side the column keeps to: start, center, end or stretch.")
    side = "start";

    private _rowAlign: UiLayout["align"] = "center";

    protected override onStart(): void {
        this._rowAlign = this.layout.align;
    }

    override update(): void {
        const width = UiCanvas.of(this.parent)?.width;
        if (!width) return;
        const isNarrow = width < this.below;
        this.layout.direction = isNarrow ? "column" : "row";
        this.layout.align = isNarrow ? this.side as UiLayout["align"] : this._rowAlign;
    }

    private get layout(): UiLayout {
        return this.parent.getBehaviour(UiLayout)!;
    }
}
