export interface PadState { left: boolean; right: boolean; jump: boolean; run: boolean; start: boolean }

export const NO_PAD: PadState = { left: false, right: false, jump: false, run: false, start: false };

/** The first gamepad: stick or cross to move, A to jump, B or X to run, Start to pause. */
export function readPad(): PadState {
    const pad = typeof navigator === "undefined" ? null : navigator.getGamepads?.().find((p) => p?.connected);
    if (!pad) return NO_PAD;
    const button = (i: number) => !!pad.buttons[i]?.pressed, x = pad.axes[0] ?? 0;
    return { left: x < -0.45 || button(14), right: x > 0.45 || button(15), jump: button(0), run: button(1) || button(2), start: button(9) };
}
