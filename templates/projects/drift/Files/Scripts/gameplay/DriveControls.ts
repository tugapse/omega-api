import { ClassMetadata, ClassType, header, Input, range, ScriptBehaviour, Signal, tooltip } from "omega-game-engine";
import { CarInput } from "../rules/CarInput";

/**
 * The player's hands on the wheel. The keys and the controllers are the
 * project's actions (Window ▸ Input): "steer", "throttle", "brake", "pedals",
 * "handbrake", "putBack" and "pause". A finger on the screen counts too:
 * whoever pushes a control hardest wins.
 */
export class DriveControls extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "DriveControls", type: ClassType.EntityBehaviour, path: "Drift",
        description: "Drives the player's car with the project's Input actions.",
    };

    @header("Controllers")
    @tooltip("How far a stick goes before it counts.")
    @range(0, 0.5, 0.01)
    deadZone = 0.12;

    readonly onPause = new Signal();
    /** Back on the road. */
    readonly onReset = new Signal();

    /** What the touch controls hold, or null without them. */
    _touch: CarInput | null = null;

    override update(): void {
        if (Input.isActionPressed("pause")) this.onPause.emit();
        if (Input.isActionPressed("putBack")) this.onReset.emit();
    }

    get input(): CarInput {
        // One stick can be both pedals: up to go, down to brake.
        const pedals = this.stick("pedals");
        const throttle = Input.isActionDown("throttle") ? 1 : Math.max(0, pedals);
        const brake = Input.isActionDown("brake") ? 1 : Math.max(0, -pedals);
        const input = new CarInput(throttle, brake, this.stick("steer"), Input.isActionDown("handbrake"));
        return this._touch ? input.strongest(this._touch) : input;
    }

    private stick(action: string): number {
        const value = Input.getAxis(action);
        return Math.abs(value) > this.deadZone ? value : 0;
    }
}
