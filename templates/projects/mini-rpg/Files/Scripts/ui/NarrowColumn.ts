import { ClassMetadata, ClassType, ScriptBehaviour, tooltip, UiCanvas, UiLayout, unit } from "omega-game-engine";

/** Turns a row into a column on a narrow screen, such as a phone held upright, and a column into a row. */
export class NarrowColumn extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "NarrowColumn", type: ClassType.EntityBehaviour, path: "Mini RPG/UI",
        description: "Turns this row into a column when the screen is narrow, and a column into a row.",
    };

    @tooltip("Narrower than this, the row is a column, and the column a row.")
    @unit("px")
    below = 640;

    @tooltip("The side its parts keep to when the screen is narrow: start, center, end or stretch.")
    side = "start";

    private _wideAlign: UiLayout["align"] = "center";
    private _isRow = true;

    protected override onStart(): void {
        this._wideAlign = this.layout.align;
        this._isRow = this.layout.direction === "row";
    }

    override update(): void {
        const width = UiCanvas.of(this.parent)?.width;
        if (!width) return;
        const isNarrow = width < this.below;
        this.layout.direction = isNarrow === this._isRow ? "column" : "row";
        this.layout.align = isNarrow ? this.side as UiLayout["align"] : this._wideAlign;
    }

    private get layout(): UiLayout {
        return this.parent.getBehaviour(UiLayout)!;
    }
}
