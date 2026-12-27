export const SWING = {
    /** Dragging down by this share of the screen's height is full power. */
    fullBack: 0.25,
    /** The swing fires once the finger is back up by this share of the way down… */
    trigger: 0.2,
    /** …at least this fast, in screens per second. */
    minFlick: 0.2,
    /** A flick within this many degrees of straight up goes straight, and one this slanted curves the most. */
    deadZone: 14,
    fullCurve: 45,
};

/** A point of the finger's path: pixels, and milliseconds. */
export interface PathPoint {
    x: number;
    y: number;
    time: number;
}

export interface Swing {
    /** 0 to 1. */
    power: number;
    /** -1 (a hook, left) to 1 (a slice, right). */
    curve: number;
}

/** The power so far: how far down the finger went from where it started. */
export function backswingPower(path: readonly PathPoint[], screenHeight: number): number {
    if (!path.length) return 0;
    const lowest = Math.max(...path.map((point) => point.y));
    return Math.max(0, Math.min(1, (lowest - path[0].y) / (screenHeight * SWING.fullBack)));
}

/**
 * The swing in a gesture as soon as there is one: the finger went down, then
 * back up quickly. The way down gives the power, and the slant of the way up
 * gives the curve.
 */
export function gestureToSwing(path: readonly PathPoint[], screenHeight: number): Swing | null {
    if (path.length < 3) return null;
    const lowest = lowestPoint(path);
    const start = path[0], turn = path[lowest], end = path[path.length - 1];
    const down = turn.y - start.y, up = turn.y - end.y;

    const wentDown = down >= screenHeight * 0.03;
    const cameBackUp = up >= Math.max(down * SWING.trigger, screenHeight * 0.02);
    if (!wentDown || !cameBackUp) return null;
    if (flickSpeed(path, lowest) / screenHeight < SWING.minFlick) return null;

    const slant = (Math.atan2(end.x - turn.x, up) * 180) / Math.PI;
    return { power: backswingPower(path, screenHeight), curve: slantToCurve(slant) };
}

/** Which point of the path is the lowest on the screen: the last one, if there are several. */
function lowestPoint(path: readonly PathPoint[]): number {
    let lowest = 0;
    path.forEach((point, i) => { if (point.y >= path[lowest].y) lowest = i; });
    return lowest;
}

/** From degrees off straight up to a curve of -1 to 1. Small slants do nothing, and it grows slowly at first. */
function slantToCurve(slant: number): number {
    const { deadZone, fullCurve } = SWING;
    const share = Math.min(1, Math.max(0, (Math.abs(slant) - deadZone) / (fullCurve - deadZone)));
    return Math.sign(slant) * share * share || 0;
}

/** How fast the finger went up over its last 80 ms, in pixels per second. */
function flickSpeed(path: readonly PathPoint[], lowest: number): number {
    const last = path.length - 1, end = path[last];
    let first = last;
    while (first > lowest && end.time - path[first - 1].time < 80) first--;
    const from = path[Math.max(lowest, first - 1)];
    const seconds = Math.max(0.016, (end.time - from.time) / 1000);
    return (from.y - end.y) / seconds;
}
