import type { Scoring } from "./match";

export type ModeId = "round" | "short" | "nearest" | "range";

/** One turn of a game: a scene, and where the shots start. */
export interface Stop {
    scene: string;
    from: "tee" | "approach";
}

export interface Mode {
    id: ModeId;
    name: string;
    description: string;
    scoring: Scoring;
    /** What one turn is called on the scorecard. */
    turnName: string;
    /** The stops of the game, given the scenes of the holes in order. */
    stops: (holes: string[]) => Stop[];
}

export const RANGE_SCENE = "Clubhouse";
/** Balls for each player at the range. */
export const RANGE_BALLS = 10;
/** Metres counted for a ball in the water or out of bounds. */
export const MISS_METRES = 30;

const tee = (scene: string): Stop => ({ scene, from: "tee" });

export const MODES: readonly Mode[] = [
    {
        id: "round", name: "Full round", scoring: "strokes", turnName: "Hole",
        description: "Every hole of Omega Valley. The fewest strokes win.",
        stops: (holes) => holes.map(tee),
    },
    {
        id: "short", name: "3 holes", scoring: "strokes", turnName: "Hole",
        description: "The first three holes: a quick round.",
        stops: (holes) => holes.slice(0, 3).map(tee),
    },
    {
        id: "nearest", name: "Nearest", scoring: "metres", turnName: "Challenge",
        description: "One shot at each of three greens. The metres left to the flag count: the fewest win.",
        stops: (holes) => [
            ...[holes[1], holes[5]].filter(Boolean).map(tee),
            ...holes.slice(0, 1).map((scene): Stop => ({ scene, from: "approach" })),
        ],
    },
    {
        id: "range", name: "Range", scoring: "points", turnName: "Ball",
        description: `${RANGE_BALLS} balls at three targets: 50, 25 or 10 points for each ring. The most points win.`,
        stops: () => Array.from({ length: RANGE_BALLS }, () => tee(RANGE_SCENE)),
    },
];

export function modeOf(id: string): Mode {
    return MODES.find((mode) => mode.id === id) ?? MODES[0];
}

/** The scenes that are holes, in the order they are played: "Hole 1", "Hole 2"… */
export function holeScenes(names: readonly string[]): string[] {
    const number = (name: string) => Number(/^Hole (\d+)/.exec(name)?.[1] ?? 0);
    return names.filter(number).sort((a, b) => number(a) - number(b));
}
