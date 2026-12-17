import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Keys } from "../core/Keys";
import { Signal } from "../core/Signal";
import { CarInput } from "../rules/car";
import { firstPad, isStartPressed, readPad } from "./gamepad";

/** What the touch controls on the screen hold. */
export interface TouchInput {
    steer: number;
    brake: number;
    handbrake: boolean;
}

/** Reads the keyboard, a gamepad and the touch controls, as one driver. */
export class DriveControls extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "DriveControls", type: ClassType.EntityBehaviour, path: "Drift",
        description: "The player's hands on the wheel.",
    };

    readonly onPause = new Signal();
    /** Back to the road. */
    readonly onReset = new Signal();

    /** On a touch screen the car goes by itself. */
    _touch: TouchInput | null = null;
    private readonly _keys = new Keys();
    private _startHeld = false;

    constructor() {
        super("DriveControls");
    }

    protected override onUpdate(): void {
        if (this._keys.pressed("p", "escape")) this.onPause.emit();
        if (this._keys.pressed("r")) this.onReset.emit();
        const pad = firstPad(), start = !!pad && isStartPressed(pad);
        if (start && !this._startHeld) this.onPause.emit();
        this._startHeld = start;
    }

    get input(): CarInput {
        const keys = this._keys, pad = firstPad(), touch = this._touch, all = [this.fromKeys(keys)];
        if (pad) all.push(readPad(pad));
        if (touch) all.push({ ...touch, throttle: touch.brake ? 0 : 1 });
        // Whoever pushes hardest.
        return all.reduce((a, b) => ({
            throttle: Math.max(a.throttle, b.throttle), brake: Math.max(a.brake, b.brake),
            steer: Math.abs(b.steer) > Math.abs(a.steer) ? b.steer : a.steer, handbrake: a.handbrake || b.handbrake,
        }));
    }

    private fromKeys(keys: Keys): CarInput {
        return {
            throttle: Number(keys.held("arrowup", "w")), brake: Number(keys.held("arrowdown", "s")),
            steer: Number(keys.held("arrowright", "d")) - Number(keys.held("arrowleft", "a")), handbrake: keys.held(" ", "shift"),
        };
    }
}
