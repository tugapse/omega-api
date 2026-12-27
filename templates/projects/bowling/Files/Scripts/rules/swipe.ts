// From a swipe on the screen to a throw: drag up to bowl, curve the swipe for spin.
import { ThrowParams } from "./throwing";

export const THROW = {
    minSpeed: 4,
    maxSpeed: 10,
    /** Largest throw angle, in radians (about 1 m sideways at the pins). */
    maxAngle: 0.06,
    /** Swipes within this many degrees of straight up throw straight. */
    deadZoneDeg: 12,
    /** A swipe this slanted (degrees) gives the largest angle. */
    fullAngleDeg: 45,
    /** Largest side spin, rad/s (about 0.5 m of hook at 7 m/s). */
    maxSpin: 25,
    /** A swipe that turns less than this (degrees) has no spin. */
    spinDeadZoneDeg: 6,
    /** A swipe that turns this much (degrees) gives the most spin. */
    spinFullDeg: 30,
};

export interface Point { x: number; y: number }

/**
 * How much a swipe turns, in degrees (positive = clockwise on screen, i.e.
 * curving to the right): the direction of its second third of length minus
 * that of its first third. The last third is left out on purpose: a thumb
 * curls sideways as it lets go, and that curl must not become spin.
 */
export function swipeTurn(path: Point[]): number {
    if (path.length < 3) return 0;
    const lengths = [0];
    for (let i = 1; i < path.length; i++) {
        lengths.push(lengths[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    }
    const total = lengths[lengths.length - 1];
    if (total < 1) return 0;
    const at = (d: number): Point => {
        let i = 1;
        while (i < path.length - 1 && lengths[i] < d) i++;
        const span = lengths[i] - lengths[i - 1] || 1;
        const t = (d - lengths[i - 1]) / span;
        return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, y: path[i - 1].y + (path[i].y - path[i - 1].y) * t };
    };
    const a = path[0], b = at(total / 3), c = at((2 * total) / 3);
    const first = Math.atan2(b.x - a.x, a.y - b.y);
    const second = Math.atan2(c.x - b.x, b.y - c.y);
    let turn = ((second - first) * 180) / Math.PI;
    if (turn > 180) turn -= 360;
    if (turn < -180) turn += 360;
    return turn;
}

/**
 * A swipe to a throw, or null when it was not an upward swipe.
 * Speed comes from the release velocity (CSS px/s, y down), as screen heights
 * per second, so it is the same on every screen. Direction comes from the
 * whole swipe (start to release), not the last moment: a thumb curls
 * sideways as it lets go. Swipes near straight up throw straight, and the
 * angle grows slowly past that, so an aimed throw takes a clearly slanted swipe.
 * Spin comes from `turnDeg` (see {@link swipeTurn}): the ball follows the
 * drawing, so a swipe curving to the left hooks to the left.
 */
export function gestureToThrow(vx: number, vy: number, dx: number, dy: number, screenHeight: number, turnDeg = 0): ThrowParams | null {
    if (vy > -200 || dy >= 0) return null;
    const speed = Math.min(THROW.maxSpeed, Math.max(THROW.minSpeed, throwSpeed(-vy, screenHeight)));
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const angle = Math.sign(deg) * ramp(Math.abs(deg), THROW.deadZoneDeg, THROW.fullAngleDeg) ** 1.5 * THROW.maxAngle;
    const spin = -Math.sign(turnDeg) * ramp(Math.abs(turnDeg), THROW.spinDeadZoneDeg, THROW.spinFullDeg) * THROW.maxSpin;
    return { speed, angle: angle || 0, spin: spin || 0 };
}

/** How long before a point its speed is measured over. Milliseconds. */
const SPEED_TIME = 80;

/**
 * How hard the ball would go if the finger lifted at a point of the swipe:
 * 0 for the slowest throw, 1 for the fastest. `times` has the time of each point, in ms.
 */
export function swipeStrength(path: Point[], times: number[], point: number, screenHeight: number): number {
    let from = point;
    while (from > 0 && times[point] - times[from - 1] < SPEED_TIME) from--;
    const seconds = (times[point] - times[from]) / 1000;
    if (seconds <= 0) return 0;
    const up = Math.max(0, path[from].y - path[point].y) / seconds;
    return ramp(throwSpeed(up, screenHeight), THROW.minSpeed, THROW.maxSpeed);
}

/** From the speed of the finger (pixels a second, up) to that of the ball (metres a second). */
function throwSpeed(up: number, screenHeight: number): number {
    return 3 + 1.6 * (up / Math.max(1, screenHeight));
}

/** 0 below `from`, 1 above `to`, linear between. */
function ramp(value: number, from: number, to: number): number {
    return Math.min(1, Math.max(0, (value - from) / (to - from)));
}
