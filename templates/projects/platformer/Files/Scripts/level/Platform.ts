import { PLATFORM_THICKNESS, PlatformState } from "../rules/platformMotion";
import { Actor } from "./Actor";

/** Room left at each side, and the width of the ends. */
const GAP = 0.02, END = 0.07;

/**
 * Something to stand on and jump up through. The entity is at the left end,
 * and its height is that of the top. Its parts are "Plank", "Left end" and "Right end".
 */
export abstract class Platform extends Actor {
    override readonly _order: number = 5;
    /** How wide it is, in metres. */
    width = 3;
    readonly _state: PlatformState = { x: 0, top: 0, width: 0, dx: 0, dy: 0, solid: true };
    private _built = 0;

    override update(elapsed: number): void {
        this.fit();
        super.update(elapsed);
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        Object.assign(this._state, { x: this._home.x, top: this._home.y, width: this.width, dx: 0, dy: 0, solid: true });
    }

    /** The hero came down on it. */
    stoodOn(): void { }

    override get span(): { left: number; right: number } {
        return { left: this._state.x, right: this._state.x + this.width };
    }

    override refresh(_dt: number): void {
        this.place(this._state.x, this._state.top);
    }

    /** Stretches the plank when the width changed, also while editing. */
    private fit(): void {
        if (this._built === this.width || !(this.width > 0)) return;
        this._built = this.width;
        const plank = this.parent.findChild("Plank"), left = this.parent.findChild("Left end"), right = this.parent.findChild("Right end");
        const y = -PLATFORM_THICKNESS / 2;
        plank?.transform.setLocalPosition(this.width / 2, y, 0);
        plank?.transform.setLocalScale(this.width - 2 * GAP, PLATFORM_THICKNESS, 1.3);
        left?.transform.setLocalPosition(END + GAP / 2, y, 0);
        right?.transform.setLocalPosition(this.width - END - GAP / 2, y, 0);
    }
}
