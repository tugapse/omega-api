import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Keys } from "../core/Keys";
import { HeroInput } from "../rules/heroMotion";
import { NO_PAD, readPad } from "./gamepad";

export type TouchButton = "left" | "right" | "jump" | "run";

const KEYS: Record<TouchButton, string[]> = {
    left: ["ArrowLeft", "a", "A"],
    right: ["ArrowRight", "d", "D"],
    jump: [" ", "ArrowUp", "w", "W", "k", "K"],
    run: ["Shift", "j", "J"],
};

/** Keyboard, gamepad and touch, as one answer per step. A tap shorter than a frame still counts. */
export class HeroControls extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "HeroControls", type: ClassType.EntityBehaviour, path: "Platformer/Hero",
        description: "Reads the keyboard, the gamepad and the buttons on screen.",
    };

    /** What a test or a demo presses instead of the player. */
    _autopilot: (() => HeroInput) | null = null;
    /** The buttons on screen that a finger is on; the HUD writes it. */
    readonly _touch = new Set<TouchButton>();
    private readonly _keys = new Keys();
    private _pad = NO_PAD;
    private _pressed = false;
    private _last: HeroInput | null = null;

    constructor() {
        super("HeroControls");
    }

    /** The jump button is down. */
    get jumping(): boolean {
        return this._last?.jump ?? false;
    }

    protected override onUpdate(_dt: number): void {
        const pad = readPad();
        if (this._keys.pressed(...KEYS.jump) || (pad.jump && !this._pad.jump)) this._pressed = true;
        this._pad = pad;
    }

    /** A finger came down on a button, or left it. */
    touch(button: TouchButton, down: boolean): void {
        if (down && button === "jump" && !this._touch.has("jump")) this._pressed = true;
        if (down) this._touch.add(button);
        else this._touch.delete(button);
    }

    /** The answer for one step. A press of the jump button is given once. */
    read(): HeroInput {
        this._last = this._autopilot?.() ?? {
            left: this.held("left"), right: this.held("right"), run: this.held("run"),
            jump: this.held("jump") || this._pressed, jumpPressed: this._pressed,
        };
        this._pressed = false;
        return this._last;
    }

    /** Forgets a press that was meant for something else. */
    clear(): void {
        this._pressed = false;
    }

    private held(button: TouchButton): boolean {
        return this._pad[button] || this._touch.has(button) || this._keys.held(...KEYS[button]);
    }
}
