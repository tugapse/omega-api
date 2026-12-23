import { describe, test } from "node:test";
import { CarPhysics } from "../Files/Scripts/rules/CarPhysics";
import { CarState } from "../Files/Scripts/rules/CarState";
import { DriftScore } from "../Files/Scripts/rules/DriftScore";
import { carAt, hold, STEP } from "./drive";
import { expect } from "./expect";

/** A car sliding at `deg` degrees and `speed` m/s (the velocity off the nose). */
function sliding(deg: number, speed = 20): CarState {
    const car = new CarState(), angle = (deg * Math.PI) / 180;
    car.vx = Math.cos(angle) * speed;
    car.vy = Math.sin(angle) * speed;
    return car;
}

/** Scores the same car for some seconds. */
function score(s: DriftScore, car: CarState, seconds: number): void {
    for (let t = 0; t < seconds; t += STEP) s.update(car, 0, STEP);
}

describe("drift score", () => {
    test("earns degrees × speed / 10 a second while sliding, banked after a moment straight", () => {
        const s = new DriftScore();
        score(s, sliding(30, 20), 1);
        expect(s.chain).toBeCloseTo(60, -1);
        const straight = sliding(0, 20);
        let event = null;
        for (let t = 0; t < DriftScore.LINK_TIME + 0.1 && !event; t += STEP) event = s.update(straight, 0, STEP);
        expect(event).toBe("banked");
        expect(s.total).toBeGreaterThan(55);
        expect(s.chain).toBe(0);
    });

    test("does not count a small angle or a slow slide", () => {
        const s = new DriftScore();
        score(s, sliding(8, 25), 1);
        score(s, sliding(40, 6), 1);
        expect(s.chain).toBe(0);
    });

    test("links drifts into a multiplier, up to ×5", () => {
        const s = new DriftScore();
        for (let k = 0; k < 7; k++) {
            score(s, sliding(30), 0.5);
            score(s, sliding(0), 0.5);
        }
        expect(s.multiplier).toBe(5);
        expect(s.pending).toBeCloseTo(s.chain * 5, -1);
    });

    test("loses the chain on a wall hit, but not on a soft touch", () => {
        const s = new DriftScore();
        score(s, sliding(30), 1);
        expect(s.update(sliding(30), 8, STEP)).toBe("lost");
        expect(s.chain).toBe(0);
        expect(s.multiplier).toBe(1);
        score(s, sliding(30), 0.5);
        expect(s.update(sliding(30), 1, STEP)).not.toBe("lost");
    });

    test("fills the turbo, which fires as the drift ends and makes the car faster", () => {
        const s = new DriftScore();
        const drifting = sliding(35, 25);
        while (s.charge < 1) s.update(drifting, 0, STEP);
        const straight = sliding(0, 25);
        expect(s.update(straight, 0, STEP)).toBe("turbo");
        expect(straight.boost).toBe(DriftScore.TURBO_TIME);
        expect(s.charge).toBe(0);
        // Boosted, the car pulls past its top speed.
        const fast = carAt(0, 0, 0), slow = carAt(0, 0, 0);
        fast.car.vx = slow.car.vx = 33;
        fast.car.boost = 3;
        hold(fast.physics, { throttle: 1 }, 1.5);
        hold(slow.physics, { throttle: 1 }, 1.5);
        expect(fast.car.speed).toBeGreaterThan(slow.car.speed + 2);
        expect(fast.car.speed).toBeLessThan(34 * CarPhysics.BOOST + 0.5);
    });

    test("a handbrake slide in a bend scores", () => {
        const s = new DriftScore(), { car, physics } = carAt(0, 0, 0);
        car.vx = 24;
        for (let t = 0; t < 1.2; t += STEP) {
            hold(physics, { throttle: 0.6, steer: -1, handbrake: true }, STEP);
            s.update(car, 0, STEP);
        }
        expect(s.chain).toBeGreaterThan(20);
    });
});
