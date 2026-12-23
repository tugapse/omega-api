import { describe, test } from "node:test";
import { ComputerDriver } from "../Files/Scripts/rules/ComputerDriver";
import { Ghost, GhostRecorder } from "../Files/Scripts/rules/Ghost";
import { Race } from "../Files/Scripts/rules/Race";
import { TimeText } from "../Files/Scripts/rules/TimeText";
import { Track } from "../Files/Scripts/rules/Track";
import { carAt, input, STEP } from "./drive";
import { TRACKS } from "./tracks";
import { expect } from "./expect";

describe("race", () => {
    const L = 100;
    const go = (r: Race, along: number) => { while (r.isHeld) r.update(along, 0.1); };

    test("holds the car through three reds, then goes green", () => {
        const r = new Race(L, 2, 95);
        expect(r.lights).toEqual({ red: 0, green: false });
        r.update(95, Race.LIGHT_TIME * 1.5);
        expect(r.lights.red).toBe(1);
        r.update(95, Race.LIGHT_TIME * 2);
        expect(r.lights.red).toBe(3);
        expect(r.isHeld).toBe(true);
        expect(r.update(95, Race.LIGHT_TIME)).toBe("go");
        expect(r.isHeld).toBe(false);
        expect(r.lights.green).toBe(true);
    });

    test("counts a lap only once the whole track is driven, across the line", () => {
        const r = new Race(L, 2, 95);
        go(r, 95);
        const events: string[] = [];
        let along = 95;
        // Round once in 1 m steps, 0.1 s each.
        for (let i = 0; i < 105; i++) {
            along = (along + 1) % L;
            const e = r.update(along, 0.1);
            if (e) events.push(e);
        }
        expect(events).toEqual(["best"]);
        expect(r.times.length).toBe(1);
        expect(r.times[0]).toBeCloseTo(10.5 - 0.5, 0);
        expect(r.lap).toBe(2);
    });

    test("does not count going back and forth over the line", () => {
        const r = new Race(L, 1, 95);
        go(r, 95);
        for (let k = 0; k < 20; k++) { r.update(1, 0.1); r.update(98, 0.1); }
        expect(r.times.length).toBe(0);
        expect(r.checks).toBe(0);
    });

    test("finishes after the last lap, with the total and the best", () => {
        const r = new Race(L, 2, 0);
        go(r, 0);
        const events: string[] = [];
        let along = 0;
        for (let i = 0; i < 300 && r.phase !== "done"; i++) {
            along = (along + (i < 100 ? 1 : 2)) % L;
            const e = r.update(along, 0.1);
            if (e) events.push(e);
        }
        expect(events).toEqual(["best", "finish"]);
        expect(r.times[1]).toBeLessThan(r.times[0]);
        expect(r.total).toBeCloseTo(r.times[0] + r.times[1], 5);
        // Nothing moves once done.
        expect(r.update(50, 1)).toBe(null);
    });

    test("a lap slower than the record to beat is not a best", () => {
        const r = new Race(L, 3, 0);
        go(r, 0);
        let e = null, along = 0;
        while (!e) { along = (along + 1) % L; e = r.update(along, 0.1, 5); }
        expect(e).toBe("lap");
    });

    test("formats times", () => {
        expect(TimeText.of(62.345)).toBe("1:02.35");
        expect(TimeText.of(9.5)).toBe("0:09.50");
        expect(TimeText.of(Infinity)).toBe("–:––.––");
        expect(TimeText.delta(-0.5)).toBe("−0.50");
        expect(TimeText.delta(1.25)).toBe("+1.25");
    });

    test("records a ghost and plays it back between samples", () => {
        const rec = new GhostRecorder();
        rec.begin(0);
        for (let t = 0; t <= 2; t += STEP) rec.add(t, { x: t * 10, y: 5, heading: 0.1 * t });
        const g = rec.finish(2);
        const p = g.at(1.01)!;
        // Sampled on the first step due, so up to a step (0.08 m here) behind.
        expect(Math.abs(p.x - 10.1)).toBeLessThan(0.1);
        expect(p.y).toBeCloseTo(5, 2);
        expect(p.heading).toBeCloseTo(0.101, 2);
        expect(g.at(3)).toBe(null);
        expect(Ghost.from(JSON.parse(JSON.stringify(g)))).toEqual(g);
    });

    test("the driver finishes a race on every track", () => {
        for (const spec of TRACKS) {
            const track = new Track(spec), back = track.samples[track.samples.length - 6];
            const { car, physics } = carAt(back.x, back.y, Math.atan2(back.ty, back.tx));
            const driver = new ComputerDriver(0.5);
            let place = track.keepInside(car);
            const r = new Race(track.length, 2, place.along);
            for (let time = 0; time < 200 && !r.isDone; time += STEP) {
                physics.step(r.isHeld ? input({ brake: 1 }) : driver.drive(car, track, place));
                place = track.keepInside(car, place.index);
                r.update(place.along, STEP);
            }
            expect(r.phase).toBe("done");
            expect(r.times.length).toBe(2);
            // The second lap is a flying lap: no slower than the standing first.
            expect(r.times[1]).toBeLessThan(r.times[0] + 0.5);
        }
    });
});
