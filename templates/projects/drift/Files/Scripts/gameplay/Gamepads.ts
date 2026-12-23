import { CarInput } from "../rules/CarInput";

/** The standard gamepad layout: the stick or the cross steers, RT or A goes, LT or X brakes, B or RB is the handbrake. */
export class Gamepads {
    static readonly DEAD_ZONE = 0.12;

    /** The first pad plugged in. */
    static first(): Gamepad | undefined {
        return navigator.getGamepads?.().find((pad): pad is Gamepad => !!pad?.connected);
    }

    static read(pad: Gamepad): CarInput {
        const button = (index: number) => pad.buttons[index]?.value ?? 0;
        const stick = pad.axes[0] ?? 0;
        const steer = Math.abs(stick) > Gamepads.DEAD_ZONE ? stick : button(15) - button(14);
        return new CarInput(Math.max(button(7), button(0)), Math.max(button(6), button(2)), steer, button(1) > 0.5 || button(5) > 0.5);
    }

    static isStartPressed(pad: Gamepad): boolean {
        return !!pad.buttons[9]?.pressed;
    }
}
