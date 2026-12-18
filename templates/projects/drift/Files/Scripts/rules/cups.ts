/** A race of a cup: the scene of its track, and whether it runs the other way round. */
export interface CupRace {
    scene: string;
    reversed: boolean;
}

export interface Cup {
    name: string;
    /** Shown under its name and beside its tracks. */
    place: string;
    races: CupRace[];
    /** How hard its slowest and its quickest rivals push, 0 to 1. */
    pace: [number, number];
    /** The car of each rival, by its name in the garage. */
    cars: string[];
}

/** A cup of two tracks, and the first of them again the other way round. */
function races(first: string, second: string): CupRace[] {
    return [{ scene: first, reversed: false }, { scene: second, reversed: false }, { scene: first, reversed: true }];
}

export const CUPS: Cup[] = [
    { name: "City Cup", place: "City at night", races: races("Neon Avenue", "Night Harbor"), pace: [0, 0.3], cars: ["Pebble", "Pebble", "Pebble", "Pebble", "Pebble"] },
    { name: "Desert Cup", place: "Desert", races: races("Golden Dunes", "Red Canyon"), pace: [0.2, 0.6], cars: ["Pebble", "Spark", "Pebble", "Spark", "Thunder"] },
    { name: "Mountain Cup", place: "Snowy mountains", races: races("Frozen Peak", "White Valley"), pace: [0.45, 0.85], cars: ["Spark", "Thunder", "Spark", "Thunder", "Comet"] },
];

export const RIVALS = ["Nico", "Ines", "Theo", "Marta", "Ray"];

/** Points for each place, first to sixth. */
export const POINTS = [10, 8, 6, 5, 4, 3];

/** Where a track is, for the menu. Tracks outside the cups have no place. */
export function placeOf(scene: string): string {
    return CUPS.find((cup) => cup.races.some((race) => race.scene === scene))?.place ?? "";
}

/** How hard each rival pushes, from `from` to `to`. */
export function spreadPace([from, to]: [number, number]): number[] {
    return RIVALS.map((_, i) => from + ((to - from) * i) / (RIVALS.length - 1));
}
