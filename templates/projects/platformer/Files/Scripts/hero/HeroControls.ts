import { ClassMetadata, ClassType, header, hidden, Input, range, ScriptBehaviour, tooltip } from "omega-game-engine";
import { HeroInput } from "../rules/heroMotion";

export type TouchButton = "left" | "right" | "jump" | "run";

/**
 * What the player asks for, as one answer per step. The keys and the
 * controllers are the project's actions (Window ▸ Input): "move", "jump" and
 * "run". A tap shorter than a frame still counts.
 */
export class HeroControls extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "HeroControls", type: ClassType.EntityBehaviour, path: "Platformer/Hero",
        description: "Turns the project's Input actions and the buttons on screen into what the hero does.",
    };

    @header("Controllers")
    @tooltip("How far the stick goes before the hero moves.")
    @range(0.1, 0.9, 0.05)
    stickThreshold = 0.45;

    /** What a test or a demo presses instead of the player. */
    _autopilot: (() => HeroInput) | null = null;
    /** The buttons on screen that a finger is on; the HUD writes it. */
    @hidden readonly _touch = new Set<TouchButton>();
    private _pressed = false;
    /** "jump" was already down when the game went on: it must come up before it counts. */
    private _mustRelease = false;
    private _last: HeroInput | null = null;

    /** The jump button is down. */
    get jumping(): boolean {
        return this._last?.jump ?? false;
    }

    override update(_dt: number): void {
        if (!Input.isActionDown("jump")) this._mustRelease = false;
        else if (Input.isActionPressed("jump") && !this._mustRelease) this._pressed = true;
    }

    /** A finger came down on a button, or left it. */
    touch(button: TouchButton, down: boolean): void {
        if (down && button === "jump" && !this._touch.has("jump")) this._pressed = true;
        if (down) this._touch.add(button);
        else this._touch.delete(button);
    }

    /** The answer for one step. A press of the jump button is given once. */
    read(): HeroInput {
        this._last = this._autopilot?.() ?? this.ask();
        this._pressed = false;
        return this._last;
    }

    private ask(): HeroInput {
        const side = Input.getAxis("move"), touch = this._touch;
        const jump = touch.has("jump") || (Input.isActionDown("jump") && !this._mustRelease);
        return {
            left: side < -this.stickThreshold || touch.has("left"),
            right: side > this.stickThreshold || touch.has("right"),
            run: Input.isActionDown("run") || touch.has("run"),
            jump: jump || this._pressed,
            jumpPressed: this._pressed,
        };
    }

    /** Forgets a press that was meant for something else, like a button of a menu. */
    clear(): void {
        this._pressed = false;
        this._mustRelease = true;
    }
}
