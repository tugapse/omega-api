import { CarInput } from "../rules/car";

const DEAD_ZONE = 0.12;

export function firstPad(): Gamepad | undefined {
    return navigator.getGamepads?.().find((pad): pad is Gamepad => !!pad?.connected);
}

/** The standard layout: the stick or the cross steers, RT or A goes, LT or X brakes, B or RB is the handbrake. */
export function readPad(pad: Gamepad): CarInput {
    const button = (index: number) => pad.buttons[index]?.value ?? 0, stick = pad.axes[0] ?? 0;
    return {
        steer: Math.abs(stick) > DEAD_ZONE ? stick : button(15) - button(14),
        throttle: Math.max(button(7), button(0)), brake: Math.max(button(6), button(2)), handbrake: button(1) > 0.5 || button(5) > 0.5,
    };
}

export const isStartPressed = (pad: Gamepad) => !!pad.buttons[9]?.pressed;
