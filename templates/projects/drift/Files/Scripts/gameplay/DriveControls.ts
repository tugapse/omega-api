import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Keys } from "../core/Keys";
import { Signal } from "../core/Signal";
import { CarInput } from "../rules/CarInput";
import { Gamepads } from "./Gamepads";

/**
 * Reads the keyboard, a gamepad and the touch controls, as one driver:
 * whoever pushes a control hardest wins.
 *
 * Keys: arrows or WASD drive, Space or Shift is the handbrake, R puts the car
 * back on the road, P or Escape pauses.
 */
export class DriveControls extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "DriveControls", type: ClassType.EntityBehaviour, path: "Drift",
        description: "The player's hands on the wheel.",
    };

    readonly onPause = new Signal();
    /** Back on the road. */
    readonly onReset = new Signal();

    /** What the touch controls hold, or null without them. */
    _touch: CarInput | null = null;
    private readonly _keys = new Keys();
    private _startHeld = false;

    constructor() {
        super("DriveControls");
    }

    protected override onUpdate(): void {
        if (this._keys.pressed("p", "escape")) this.onPause.emit();
        if (this._keys.pressed("r")) this.onReset.emit();
        const pad = Gamepads.first(), start = !!pad && Gamepads.isStartPressed(pad);
        if (start && !this._startHeld) this.onPause.emit();
        this._startHeld = start;
    }

    get input(): CarInput {
        let input = this.fromKeys();
        const pad = Gamepads.first();
        if (pad) input = input.strongest(Gamepads.read(pad));
        if (this._touch) input = input.strongest(this._touch);
        return input;
    }

    private fromKeys(): CarInput {
        const keys = this._keys;
        const steer = Number(keys.held("arrowright", "d")) - Number(keys.held("arrowleft", "a"));
        return new CarInput(Number(keys.held("arrowup", "w")), Number(keys.held("arrowdown", "s")), steer, keys.held(" ", "shift"));
    }
}
