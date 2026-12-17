import { CAR, CarSpec } from "../Files/Scripts/rules/carSpec";

/** The four cars of the garage, in the units of the rules. */
export const CARS: { name: string; spec: CarSpec }[] = [
    { name: "Pebble", spec: CAR },
    { name: "Spark", spec: { ...CAR, mass: 860, power: 140000, drive: 12000, top: 35.5 } },
    { name: "Thunder", spec: { ...CAR, mass: 1000, inertia: 1250, power: 165000, drive: 13000, top: 38, gripFront: 1.05, gripRear: 1.15, brake: 12500 } },
    { name: "Comet", spec: { ...CAR, mass: 920, power: 185000, drive: 13500, top: 40, gripFront: 1.12, gripRear: 1.22, brake: 13000, steerHigh: 0.25 } },
];
