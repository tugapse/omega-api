/** How a race ended for the player. */
export interface RaceResult {
    /** The racers by place; 0 is the player. */
    order: number[];
    place: number;
    total: number;
    lap: number;
    points: number;
    /** The most points banked at once. */
    bestChain: number;
    /** Medals won now, 0 for none. */
    lapMedal: number;
    driftMedal: number;
}
