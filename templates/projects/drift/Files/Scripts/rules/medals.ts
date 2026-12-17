export const MEDALS = ["", "bronze", "silver", "gold"];

/** The mean speed (m/s) of a lap worth bronze, silver and gold. */
const LAP_SPEEDS = [22, 26, 30];
/** The drift points of a race for each metre of track worth bronze, silver and gold. */
const DRIFT_RATES = [1, 2, 3.5];

/** 0 for none, then 1 bronze, 2 silver, 3 gold. */
export function lapMedal(length: number, lap: number): number {
    return lap > 0 ? LAP_SPEEDS.filter((speed) => lap <= length / speed).length : 0;
}

export function driftMedal(length: number, points: number): number {
    return DRIFT_RATES.filter((rate) => points >= length * rate).length;
}
