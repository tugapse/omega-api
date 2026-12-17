import type { CarOffer } from "../cars/CarOffer";
import type { Entry } from "../gameplay/RaceField";
import { RIVALS, spreadPace } from "../rules/cups";
import { makeRival } from "../rules/rival";
import type { Session } from "../rules/Session";

/** A colour for each rival, so they are told apart whatever they drive. */
const PAINTS: [number, number, number][] = [[0.2, 0.6, 1], [1, 0.75, 0.15], [0.3, 0.85, 0.4], [0.65, 0.35, 0.95], [1, 0.45, 0.15], [0.95, 0.25, 0.45]];
/** Where each one likes to drive: metres from the middle of the road. */
const LANES = [-3, 3, -1.5, 1.5, 0, 0];
/** The pace of the rivals in a single race. */
const RACE_PACE: [number, number] = [0.1, 0.58];

function rivals(paces: number[], carOf: (index: number) => CarOffer): Entry[] {
    return paces.map((pace, i) => ({
        name: RIVALS[i] ?? "Omega", carPrefab: carOf(i).carPrefab, paint: PAINTS[i], driver: makeRival(pace, LANES[i]),
    }));
}

/** Six drivers of the computer, to look at behind the menu. */
export function showLineup(garage: CarOffer[]): Entry[] {
    return rivals([0.9, 0.5, 0.6, 0.7, 0.8, 0.4], (i) => garage[i % garage.length]);
}

/** The player and whoever the mode brings. */
export function lineupOf({ mode, car, championship }: Session, garage: CarOffer[]): Entry[] {
    const offer = (title: string) => garage.find((one) => one.title === title) ?? garage[0], mine = offer(car);
    const player: Entry = { name: "You", carPrefab: mine.carPrefab, driver: null };
    if (mode === "trial") return [player];
    const cup = championship?.cup;
    // In a single race everyone has the same car.
    return [player, ...rivals(spreadPace(cup?.pace ?? RACE_PACE), (i) => (cup ? offer(cup.cars[i]) : mine))];
}
