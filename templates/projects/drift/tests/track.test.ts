import { describe, test } from "node:test";
import { CarSpec } from "../Files/Scripts/rules/CarSpec";
import { Track } from "../Files/Scripts/rules/Track";
import { carAt, hold, lap, STEP } from "./drive";
import { ALL_TRACKS as TRACKS } from "./tracks";
import { expect } from "./expect";

describe("track", () => {
    // A circle of radius 50 round the origin, driven counter-clockwise from (50, 0).
    const points: [number, number][] = [];
    for (let i = 0; i < 16; i++) points.push([50 * Math.cos((i / 16) * Math.PI * 2), 50 * Math.sin((i / 16) * Math.PI * 2)]);
    const circle = new Track({ off: { grip: 0.6, drag: 260 }, width: 10, kerb: 1, runoff: 4, points });

    test("samples a closed line about a metre apart, with left normals", () => {
        const t = circle;
        expect(t.length).toBeCloseTo(2 * Math.PI * 50, -1);
        const gaps = t.samples.map((p, i) => { const q = t.samples[(i + 1) % t.samples.length]; return Math.hypot(q.x - p.x, q.y - p.y); });
        expect(Math.max(...gaps)).toBeLessThan(1.1);
        // Counter-clockwise: every bend goes left.
        expect(t.samples.every((p) => p.bend > -1e-3)).toBe(true);
        const p = t.samples[0];
        expect(p.tx * p.nx + p.ty * p.ny).toBeCloseTo(0);
        expect(p.tx * p.ny - p.ty * p.nx).toBeCloseTo(1);
    });

    test("places a point along and across, and tells the surface", () => {
        // 3 m inside the circle is 3 m to the left.
        const near = circle.placeOf(47 * Math.cos(0.5), 47 * Math.sin(0.5));
        expect(near.side).toBeGreaterThan(2.5);
        expect(near.side).toBeLessThan(3.5);
        expect(circle.surfaceAt(near.side)).toBe("road");
        expect(circle.surfaceAt(5.5)).toBe("kerb");
        expect(circle.surfaceAt(-8)).toBe("off");
        expect(near.along).toBeCloseTo(25, 0);
        const later = circle.placeOf(47 * Math.cos(0.52), 47 * Math.sin(0.52), near.index);
        expect(later.along - near.along).toBeCloseTo(1, 0);
    });

    test("bounces a car off the wall and keeps it inside", () => {
        // Heading straight out of the circle at 20 m/s.
        const { car, physics } = carAt(52, 0, 0);
        car.vx = 20;
        let place = circle.keepInside(car);
        let hit = 0;
        for (let t = 0; t < 1; t += STEP) {
            hold(physics, {}, STEP);
            place = circle.keepInside(car, place.index);
            hit = Math.max(hit, place.wallHit);
        }
        expect(hit).toBeGreaterThan(10);
        expect(Math.abs(place.side)).toBeLessThanOrEqual(circle.wall - car.spec.radius + 1e-6);
        expect(car.vx).toBeLessThan(0);
    });

    for (const spec of TRACKS) {
        describe(spec.name, () => {
            const t = new Track(spec);

            test("never comes back near itself (walls apart) and has no bend tighter than 12 m", () => {
                const n = t.samples.length;
                for (let i = 0; i < n; i += 2) {
                    expect(Math.abs(t.samples[i].bend)).toBeLessThan(1 / 12);
                    for (let j = i + 2; j < n; j += 2) {
                        const along = Math.min(j - i, n - (j - i)) * (t.length / n);
                        if (along < 80) continue;
                        expect(Math.hypot(t.samples[i].x - t.samples[j].x, t.samples[i].y - t.samples[j].y)).toBeGreaterThan(2 * t.wall + 4);
                    }
                }
            });

            test("is lapped by the driver without leaving the road or touching a wall", () => {
                const { travelled, widest, hits } = lap(t, new CarSpec());
                expect(travelled).toBeGreaterThanOrEqual(t.length);
                expect(hits).toBe(0);
                expect(widest).toBeLessThan(t.kerbEdge);
            });
        });
    }
});
