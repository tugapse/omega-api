/** A race of a cup: the scene of its track, and whether it runs the other way round. */
export interface CupRace {
    scene: string;
    reversed: boolean;
}

/** A championship of three races against the five rivals. */
export class Cup {
    /** The rivals of every cup, in their order. */
    static readonly RIVALS = ["Nico", "Ines", "Theo", "Marta", "Ray"];
    /** Points for each place, first to sixth. */
    static readonly POINTS = [10, 8, 6, 5, 4, 3];

    constructor(
        readonly name: string,
        /** Shown under its name and beside its tracks. */
        readonly place: string,
        readonly races: readonly CupRace[],
        /** How hard its slowest and its quickest rivals push, 0 to 1. */
        readonly pace: [number, number],
        /** The car of each rival, by its name in the garage. */
        readonly cars: readonly string[],
    ) { }

    /** A cup of two tracks, and the first of them again the other way round. */
    static ofTracks(name: string, place: string, first: string, second: string, pace: [number, number], cars: string[]): Cup {
        const races = [{ scene: first, reversed: false }, { scene: second, reversed: false }, { scene: first, reversed: true }];
        return new Cup(name, place, races, pace, cars);
    }

    /** How hard each rival pushes, from the slowest to the quickest. */
    static paces([from, to]: [number, number]): number[] {
        const last = Cup.RIVALS.length - 1;
        return Cup.RIVALS.map((_, i) => from + ((to - from) * i) / last);
    }

    /** Where a track is, for the menu. Tracks outside the cups have no place. */
    static placeOf(scene: string): string {
        return CUPS.find((cup) => cup.races.some((race) => race.scene === scene))?.place ?? "";
    }
}

/** The cups, easiest first: a podium in one opens the next. */
export const CUPS: readonly Cup[] = [
    Cup.ofTracks("City Cup", "City at night", "Neon Avenue", "Night Harbor", [0, 0.3], ["Pebble", "Pebble", "Pebble", "Pebble", "Pebble"]),
    Cup.ofTracks("Desert Cup", "Desert", "Golden Dunes", "Red Canyon", [0.2, 0.6], ["Pebble", "Spark", "Pebble", "Spark", "Thunder"]),
    Cup.ofTracks("Mountain Cup", "Snowy mountains", "Frozen Peak", "White Valley", [0.45, 0.85], ["Spark", "Thunder", "Spark", "Thunder", "Comet"]),
];
