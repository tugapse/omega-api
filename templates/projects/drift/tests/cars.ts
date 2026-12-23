import { CarSpec } from "../Files/Scripts/rules/CarSpec";

/** The four cars of the garage, in the units of the rules (as `layout.ts` gives them to the `Car` behaviour). */
const PEBBLE = new CarSpec();
export const CARS: { name: string; spec: CarSpec }[] = [
    { name: "Pebble", spec: PEBBLE },
    { name: "Spark", spec: PEBBLE.with({ mass: 860, acceleration: 9, topSpeed: 35.5 }) },
    { name: "Thunder", spec: PEBBLE.with({ mass: 1000, acceleration: 9.5, topSpeed: 38, cornering: 1.35, braking: 17 }) },
    { name: "Comet", spec: PEBBLE.with({ mass: 920, acceleration: 10.5, topSpeed: 40, cornering: 1.45, braking: 18, fastSteering: 0.12 }) },
];
