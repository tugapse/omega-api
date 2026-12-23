/** Medals for a track: one for the lap time and one for the drift points. 0 is none, then 1 bronze, 2 silver, 3 gold. */
export class Medals {
    static readonly NAMES = ["", "bronze", "silver", "gold"];
    /** The mean speed (m/s) of a lap worth bronze, silver and gold. */
    static readonly LAP_SPEEDS = [22, 26, 30];
    /** Drift points of a race, for each metre of track, worth bronze, silver and gold. */
    static readonly DRIFT_RATES = [1, 2, 3.5];

    static forLap(trackLength: number, lap: number): number {
        return lap > 0 ? Medals.LAP_SPEEDS.filter((speed) => lap <= trackLength / speed).length : 0;
    }

    static forDrift(trackLength: number, points: number): number {
        return Medals.DRIFT_RATES.filter((rate) => points >= trackLength * rate).length;
    }
}
