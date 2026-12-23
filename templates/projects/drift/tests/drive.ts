import { CarInput } from "../Files/Scripts/rules/CarInput";
import { CarPhysics } from "../Files/Scripts/rules/CarPhysics";
import { CarState } from "../Files/Scripts/rules/CarState";
import { ComputerDriver, OtherCar } from "../Files/Scripts/rules/ComputerDriver";
import { Track } from "../Files/Scripts/rules/Track";
import { TrackPlace } from "../Files/Scripts/rules/TrackPlace";
import { CarSpec } from "../Files/Scripts/rules/CarSpec";

export const STEP = CarPhysics.STEP;

/** Input in a few words. */
export const input = (parts: Partial<CarInput> = {}) => Object.assign(new CarInput(), parts);

/** A car stopped at (x, y), pointing `heading`, and its physics. */
export function carAt(x: number, y: number, heading: number, spec = new CarSpec()): { car: CarState; physics: CarPhysics } {
    const car = new CarState(spec, { x, y, heading });
    return { car, physics: new CarPhysics(car) };
}

/** Drives a car with the same input for some seconds. */
export function hold(physics: CarPhysics, parts: Partial<CarInput>, seconds: number): CarState {
    const held = input(parts);
    for (let t = 0; t < seconds; t += STEP) physics.step(held);
    return physics.car;
}

/** A computer driver round a track once, from its start: how far it got, how wide it went and how often it hit a wall. */
export function lap(track: Track, spec: CarSpec, driver = new ComputerDriver(1), limit = 120): { travelled: number; widest: number; hits: number } {
    const p0 = track.samples[0], { car, physics } = carAt(p0.x, p0.y, Math.atan2(p0.ty, p0.tx), spec);
    let place: TrackPlace = track.keepInside(car), travelled = 0, widest = 0, hits = 0;
    for (let time = 0; travelled < track.length && time < limit; time += STEP) {
        physics.step(driver.drive(car, track, place, [] as OtherCar[]));
        const next = track.keepInside(car, place.index);
        travelled += place.gapTo(next, track.length);
        place = next;
        widest = Math.max(widest, Math.abs(place.side));
        if (place.wallHit > 0) hits++;
    }
    return { travelled, widest, hits };
}
