import { describe, test } from "node:test";
import { carAt, hold, input, STEP } from "./drive";
import { expect } from "./expect";

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** A car already going at `speed` m/s along +x. */
function moving(speed: number) {
    const made = carAt(0, 0, 0);
    made.car.vx = speed;
    return made;
}

describe("car", () => {
    test("reaches 100 km/h in about 5 s and tops out near 34 m/s", () => {
        const { car, physics } = carAt(0, 0, 0);
        let t = 0;
        while (car.speed < 100 / 3.6) { physics.step(input({ throttle: 1 })); t += STEP; }
        expect(t).toBeGreaterThan(3.5);
        expect(t).toBeLessThan(6.5);
        hold(physics, { throttle: 1 }, 30);
        expect(car.speed).toBeGreaterThan(32);
        expect(car.speed).toBeLessThan(34.5);
    });

    test("drives straight along its heading", () => {
        const { car, physics } = carAt(0, 0, Math.PI / 2);
        hold(physics, { throttle: 1 }, 3);
        expect(Math.abs(car.x)).toBeLessThan(1e-6);
        expect(car.y).toBeGreaterThan(10);
    });

    test("steers right with a positive steer and left with a negative one", () => {
        const right = moving(15);
        hold(right.physics, { throttle: 0.4, steer: 0.5 }, 1);
        expect(right.car.heading).toBeLessThan(-0.2);
        const left = moving(15);
        hold(left.physics, { throttle: 0.4, steer: -0.5 }, 1);
        expect(left.car.heading).toBeGreaterThan(0.2);
    });

    test("at full lock and top speed it turns at the tyres' limit, without sliding or spinning", () => {
        const { car, physics } = moving(32);
        let widest = 0;
        for (let t = 0; t < 3; t += STEP) {
            physics.step(input({ throttle: 1, steer: 1 }));
            widest = Math.max(widest, Math.abs(car.driftAngle));
        }
        expect(degrees(widest)).toBeLessThan(6);
        expect(Math.abs(car.spin)).toBeLessThan(0.6);
        expect(car.speed).toBeGreaterThan(25);
        // Round a bend of about the radius the grip allows: v² / (1.3 g).
        expect(car.speed / Math.abs(car.spin)).toBeLessThan(110);
    });

    test("straightens up as soon as the wheel is let go", () => {
        const { car, physics } = moving(25);
        hold(physics, { throttle: 1, steer: -1 }, 1);
        hold(physics, { throttle: 1 }, 0.5);
        expect(Math.abs(car.spin)).toBeLessThan(0.05);
        expect(degrees(Math.abs(car.driftAngle))).toBeLessThan(1);
    });

    test("turns tight at low speed", () => {
        const { car, physics } = moving(6);
        hold(physics, { throttle: 0.2, steer: 1 }, 0.5);
        expect(car.speed / Math.abs(car.spin)).toBeLessThan(8);
    });

    test("swings the tail out with the handbrake into a drift, and lines up again off the throttle", () => {
        const { car, physics } = moving(22);
        hold(physics, { throttle: 0.5, steer: -1, handbrake: true }, 0.8);
        expect(degrees(Math.abs(car.driftAngle))).toBeGreaterThan(15);
        expect(car.handling).toBe("drift");
        hold(physics, {}, 1.5);
        expect(car.handling).toBe("grip");
        expect(degrees(Math.abs(car.driftAngle))).toBeLessThan(3);
    });

    test("keeps pulling for a moment after the accelerator is let go", () => {
        const { car, physics } = moving(20);
        hold(physics, { throttle: 1 }, 1);
        hold(physics, {}, 0.2);
        expect(car.power).toBeGreaterThan(0.6);
        hold(physics, {}, 0.6);
        expect(car.power).toBeLessThan(0.05);
        // The brake cuts it at once.
        hold(physics, { throttle: 1 }, 1);
        hold(physics, { brake: 1 }, 0.2);
        expect(car.power).toBeLessThan(0.05);
    });

    test("brakes to a stop, then reverses with the brake held", () => {
        const { car, physics } = moving(20);
        let t = 0;
        while (car.forwardSpeed > 0.1 && t < 5) { physics.step(input({ brake: 1 })); t += STEP; }
        expect(t).toBeLessThan(2);
        hold(physics, { brake: 1 }, 2);
        expect(car.reversing).toBe(true);
        expect(car.forwardSpeed).toBeLessThan(-3);
        expect(car.forwardSpeed).toBeGreaterThan(-car.spec.reverseSpeed - 0.1);
        hold(physics, { throttle: 1 }, 2);
        expect(car.reversing).toBe(false);
        expect(car.forwardSpeed).toBeGreaterThan(0);
    });

    test("comes to rest on its own", () => {
        const { car, physics } = moving(10);
        hold(physics, {}, 15);
        expect(car.speed).toBeLessThan(0.01);
    });

    test("holds less on grass: a wider bend and a slower car", () => {
        const road = moving(25), grass = moving(25);
        grass.car.surfaceGrip = 0.6;
        grass.car.surfaceDrag = 260;
        hold(road.physics, { throttle: 1, steer: 1 }, 1);
        hold(grass.physics, { throttle: 1, steer: 1 }, 1);
        expect(Math.abs(grass.car.heading)).toBeLessThan(Math.abs(road.car.heading) * 0.8);
        expect(grass.car.speed).toBeLessThan(road.car.speed - 3);
    });
});
