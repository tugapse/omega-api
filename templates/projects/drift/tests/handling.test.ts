import { describe, test } from "node:test";
import { CarInput } from "../Files/Scripts/rules/CarInput";
import { CarState } from "../Files/Scripts/rules/CarState";
import { DriftScore } from "../Files/Scripts/rules/DriftScore";
import { carAt, hold, STEP } from "./drive";
import { expect } from "./expect";

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** A car at 24 m/s thrown into a drift round to the left with the handbrake. */
function drifting() {
    const made = carAt(0, 0, 0);
    made.car.vx = 24;
    hold(made.physics, { throttle: 0.6, steer: -1, handbrake: true }, 0.6);
    expect(made.car.handling).toBe("drift");
    return made;
}

/** The radius (m) of the car's path, from how fast its velocity turns over some seconds. */
function pathRadius(car: CarState, step: () => void, seconds: number): number {
    const from = Math.atan2(car.vy, car.vx);
    let travelled = 0, turned = 0, last = from;
    for (let t = 0; t < seconds; t += STEP) {
        step();
        const now = Math.atan2(car.vy, car.vx);
        turned += Math.atan2(Math.sin(now - last), Math.cos(now - last));
        last = now;
        travelled += car.speed * STEP;
    }
    return travelled / Math.abs(turned);
}

describe("drift handling", () => {
    test("holds the drift on the throttle once the handbrake is let go", () => {
        const { car, physics } = drifting();
        hold(physics, { throttle: 0.6 }, 2);
        expect(car.handling).toBe("drift");
        expect(degrees(Math.abs(car.driftAngle))).toBeGreaterThan(20);
        expect(car.speed).toBeGreaterThan(18);
    });

    test("more throttle is more angle, and a line only a little wider", () => {
        const soft = drifting(), hard = drifting();
        hold(soft.physics, { throttle: 0.3 }, 1);
        hold(hard.physics, { throttle: 1 }, 1);
        expect(Math.abs(hard.car.driftAngle)).toBeGreaterThan(Math.abs(soft.car.driftAngle) + 0.2);
        const softRadius = pathRadius(soft.car, () => soft.physics.step(Object.assign(new CarInput(), { throttle: 0.3 })), 1);
        const hardRadius = pathRadius(hard.car, () => hard.physics.step(Object.assign(new CarInput(), { throttle: 1 })), 1);
        expect(hardRadius).toBeGreaterThan(softRadius * 1.05);
        expect(hardRadius).toBeLessThan(softRadius * 1.6);
    });

    test("the wheel sets the angle: into the bend for more, out of it for less", () => {
        const into = drifting(), straight = drifting(), out = drifting();
        hold(into.physics, { throttle: 0.6, steer: -1 }, 0.8);
        hold(straight.physics, { throttle: 0.6 }, 0.8);
        hold(out.physics, { throttle: 0.6, steer: 1 }, 0.8);
        const angle = (made: { car: CarState }) => Math.abs(made.car.driftAngle);
        expect(angle(into)).toBeGreaterThan(angle(straight) + 0.1);
        expect(angle(out)).toBeLessThan(angle(straight) - 0.1);
    });

    test("steering out of it off the throttle ends the drift quickly", () => {
        const { car, physics } = drifting();
        hold(physics, { steer: 1 }, 0.6);
        expect(car.handling).toBe("grip");
    });

    test("off the throttle the tyres take hold again, even steering into the bend", () => {
        const { car, physics } = drifting();
        hold(physics, { throttle: 1, steer: -1 }, 0.5);
        hold(physics, { steer: -1 }, 1.5);
        expect(car.handling).toBe("grip");
    });

    test("in a drift the throttle opens bit by bit while the key is held, and the brake closes it at once", () => {
        const { car, physics } = carAt(0, 0, 0);
        car.vx = 24;
        let started = -1;
        while (car.handling === "grip") physics.step(Object.assign(new CarInput(), { throttle: 1, steer: -1, handbrake: true }));
        started = car.power;
        expect(started).toBeLessThan(0.45);
        hold(physics, { throttle: 1 }, 0.25);
        expect(car.power).toBeGreaterThan(started + 0.2);
        expect(car.power).toBeLessThan(started + 0.4);
        hold(physics, { throttle: 1 }, 0.5);
        expect(car.power).toBe(1);
        hold(physics, { brake: 1 }, 0.1);
        expect(car.power).toBeLessThan(0.5);
    });

    test("too much throttle and wheel into the bend lets the tail go: the car spins, then the tyres hold again", () => {
        const { car, physics } = drifting();
        let t = 0;
        while (car.handling === "drift" && t < 4) { physics.step(Object.assign(new CarInput(), { throttle: 1, steer: -1 })); t += STEP; }
        expect(car.handling).toBe("spin");
        expect(t).toBeGreaterThan(0.8);
        const heading = car.heading;
        hold(physics, { throttle: 1, steer: -1 }, 1.5);
        expect(car.handling).toBe("grip");
        expect(degrees(Math.abs(car.heading - heading))).toBeGreaterThan(60);
        expect(car.speed).toBeLessThan(14);
    });

    test("a spin loses the drift chain", () => {
        const score = new DriftScore(), { car, physics } = drifting();
        const step = (parts: Partial<CarInput>, seconds: number) => {
            for (let t = 0; t < seconds; t += STEP) {
                hold(physics, parts, STEP);
                score.update(car, 0, STEP);
            }
        };
        step({ throttle: 0.6 }, 1);
        expect(score.chain).toBeGreaterThan(20);
        let lost = false;
        for (let t = 0; t < 4 && !car.isSpinning; t += STEP) {
            physics.step(Object.assign(new CarInput(), { throttle: 1, steer: -1 }));
            lost = score.update(car, 0, STEP) === "lost" || lost;
        }
        lost = score.update(car, 0, STEP) === "lost" || lost;
        expect(lost).toBe(true);
        expect(score.chain).toBe(0);
    });

    test("the handbrake with the wheel the other way swings the car across into a drift the other way", () => {
        const { car, physics } = drifting();
        hold(physics, { throttle: 0.8 }, 0.6);
        expect(car.driftSide).toBe(1);
        hold(physics, { throttle: 0.8, steer: 1 }, 0.15);
        hold(physics, { throttle: 0.8, steer: 1, handbrake: true }, 0.15);
        expect(car.handling).toBe("drift");
        expect(car.driftSide).toBe(-1);
        hold(physics, { throttle: 0.8, steer: 1 }, 1);
        expect(car.handling).toBe("drift");
        // Sliding to the left of the nose now: round to the right.
        expect(degrees(car.driftAngle)).toBeGreaterThan(15);
    });

    test("the brake and the wheel turned out of the bend bring the car back quickly", () => {
        const { car, physics } = drifting();
        hold(physics, { throttle: 1 }, 0.8);
        hold(physics, { steer: 1, brake: 0.5 }, 0.5);
        expect(car.handling).toBe("grip");
    });

    test("a knock that throws the slide the other way ends the drift", () => {
        const { car, physics } = drifting();
        // The velocity mirrored across the nose, as a wall might leave it.
        const forward = car.forwardSpeed, side = car.sideSpeed;
        car.setVelocity(forward, -side);
        hold(physics, { throttle: 1 }, STEP);
        expect(car.handling).toBe("grip");
    });

    test("a knock that throws the car sideways is not a drift", () => {
        const { car, physics } = carAt(0, 0, 0);
        car.vx = 20;
        car.vy = 8;
        hold(physics, { throttle: 1 }, 0.1);
        expect(car.handling).toBe("grip");
    });
});
