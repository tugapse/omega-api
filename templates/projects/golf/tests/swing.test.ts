import { test } from "node:test";
import { backswingPower, gestureToSwing, PathPoint, SWING } from "../Files/Scripts/rules/swing";
import { expect } from "./expect";

const HEIGHT = 800;

/** Down `back` pixels, then up `up` pixels while drifting `side`, over `ms`. */
function gesture(back: number, up: number, side = 0, ms = 120): PathPoint[] {
    const down = Array.from({ length: 11 }, (_, i) => ({ x: 200, y: 300 + back * i / 10, time: i * 40 }));
    const flick = Array.from({ length: 6 }, (_, i) => ({ x: 200 + side * (i + 1) / 6, y: 300 + back - up * (i + 1) / 6, time: 400 + ms * (i + 1) / 6 }));
    return [...down, ...flick];
}

test("the power is how far the finger went down", () => {
    expect(gestureToSwing(gesture(HEIGHT * SWING.fullBack, 300), HEIGHT)!.power).toBeCloseTo(1);
    expect(gestureToSwing(gesture(HEIGHT * SWING.fullBack / 2, 200), HEIGHT)!.power).toBeCloseTo(0.5);
    expect(backswingPower(gesture(HEIGHT, 0), HEIGHT)).toBe(1);
});

test("it fires as soon as the finger turns back up", () => {
    const path = gesture(200, 250);
    expect(gestureToSwing(path.slice(0, 13), HEIGHT)).not.toBe(null);
    expect(gestureToSwing(path.slice(0, 11), HEIGHT)).toBe(null);
});

test("a slanted flick curves the ball, a slightly crooked one does not", () => {
    expect(gestureToSwing(gesture(200, 250, 50), HEIGHT)!.curve).toBe(0);
    expect(gestureToSwing(gesture(200, 250, 250), HEIGHT)!.curve).toBeGreaterThan(0.5);
    expect(gestureToSwing(gesture(200, 250, -200), HEIGHT)!.curve).toBeLessThan(-0.2);
});

test("no swing without a quick turn up", () => {
    expect(gestureToSwing(gesture(200, 0), HEIGHT)).toBe(null);
    expect(gestureToSwing(gesture(200, 250, 0, 3000), HEIGHT)).toBe(null);
    expect(gestureToSwing(gesture(10, 10), HEIGHT)).toBe(null);
});
