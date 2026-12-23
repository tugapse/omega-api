import { describe, test } from "node:test";
import { CarCollisions } from "../Files/Scripts/rules/CarCollisions";
import { CarPhysics } from "../Files/Scripts/rules/CarPhysics";
import { CarState } from "../Files/Scripts/rules/CarState";
import { ComputerDriver, OtherCar } from "../Files/Scripts/rules/ComputerDriver";
import { Race } from "../Files/Scripts/rules/Race";
import { Track } from "../Files/Scripts/rules/Track";
import { TrackPlace } from "../Files/Scripts/rules/TrackPlace";
import { CARS } from "./cars";
import { input, lap, STEP } from "./drive";
import { expect } from "./expect";
import { TRACKS } from "./tracks";

describe("traffic", () => {
    test("pushes two overlapping cars apart and bounces them", () => {
        const a = new CarState(undefined, { x: 0, y: 0, heading: 0 }), b = new CarState(undefined, { x: 2.5, y: 0, heading: Math.PI });
        a.vx = 10;
        b.vx = -10;
        const hits = CarCollisions.resolve([a, b]);
        expect(hits[0]).toBeGreaterThan(15);
        expect(a.vx).toBeLessThan(0);
        expect(b.vx).toBeGreaterThan(0);
        // Nose to nose they are apart now.
        const gap = Math.abs((a.x + CarCollisions.ALONG) - (b.x - CarCollisions.ALONG));
        expect(gap).toBeGreaterThanOrEqual(CarCollisions.RADIUS * 2 - 1e-6);
    });

    test("leaves cars apart alone", () => {
        const a = new CarState(), b = new CarState(undefined, { x: 0, y: 3, heading: 0 });
        a.vx = 10;
        expect(CarCollisions.resolve([a, b])).toEqual([0, 0]);
        expect(a.vx).toBe(10);
    });

    test("a heavier car is pushed less", () => {
        const light = new CarState(CARS[1].spec), heavy = new CarState(CARS[2].spec, { x: 1.8, y: 0, heading: 0 });
        light.vx = 8;
        CarCollisions.resolve([light, heavy]);
        expect(Math.abs(heavy.vx)).toBeLessThan(Math.abs(light.vx - 8));
    });
});

describe("cars", () => {
    for (const model of CARS) {
        test(`${model.name} laps every track at full pace, never off the road`, () => {
            for (const spec of TRACKS) {
                const track = new Track(spec), { travelled, widest, hits } = lap(track, model.spec, new ComputerDriver(1), 90);
                expect(travelled).toBeGreaterThanOrEqual(track.length);
                expect(hits).toBe(0);
                expect(widest).toBeLessThan(track.kerbEdge);
            }
        });
    }
});

describe("a race against five rivals", () => {
    for (const spec of TRACKS) {
        test(`${spec.name}: all six finish two laps, bumping now and then, never stuck`, () => {
            const track = new Track(spec), count = track.samples.length;
            const cars = Array.from({ length: 6 }, (_, i) => {
                const at = track.samples[(count - 6 - Math.floor(i / 2) * 8) % count], side = i % 2 ? -3 : 3;
                return new CarState(CARS[i % 4].spec, { x: at.x + at.nx * side, y: at.y + at.ny * side, heading: Math.atan2(at.ty, at.tx) });
            });
            const physics = cars.map((car) => new CarPhysics(car));
            const drivers = cars.map((_, i) => new ComputerDriver(0.5 + i * 0.1, [-3, 3, 0, -2, 2, -1][i]));
            let places: TrackPlace[] = cars.map((car) => track.keepInside(car));
            const races = places.map((place) => new Race(track.length, 2, place.along));
            let wallHits = 0;
            for (let time = 0; time < 160 && races.some((race) => !race.isDone); time += STEP) {
                cars.forEach((car, i) => {
                    const others: OtherCar[] = cars.flatMap((other, j) => (j === i ? [] : [{ car: other, place: places[j] }]));
                    physics[i].step(races[i].isHeld ? input() : drivers[i].drive(car, track, places[i], others));
                });
                CarCollisions.resolve(cars);
                places = cars.map((car, i) => track.keepInside(car, places[i].index));
                places.forEach((place, i) => {
                    races[i].update(place.along, STEP);
                    if (place.wallHit > 3) wallHits++;
                });
            }
            expect(races.every((race) => race.isDone)).toBe(true);
            expect(wallHits).toBeLessThan(40);
            expect(new Set(Race.standings(races)).size).toBe(6);
        });
    }
});
