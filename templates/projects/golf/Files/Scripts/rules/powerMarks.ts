import { NO_CUP, Shot, simulate } from "./ballFlight";
import { ClubId, MAX_PUTT, MIN_POWER } from "./clubs";
import { Ground, Spot, spotAlong } from "./surfaces";

/** The powers marked on the power bar and on the map. */
export const POWER_MARKS = [0.25, 0.5, 0.75, 1] as const;

/**
 * Where a straight swing leaves the ball, from where it lies: with its roll,
 * but without the wind and the trees. A putt is told as on a flat green, for
 * its slopes are the player's to read.
 */
export function restingSpot(ground: Ground, ball: Spot, club: ClubId, aim: number, power: number, shotOf: (power: number) => Shot): Spot {
    const p = Math.max(MIN_POWER, Math.min(1, power));
    if (club === "putter") return spotAlong(ball, aim, p * MAX_PUTT);
    const [x, , z] = simulate({ ground, cup: NO_CUP }, ball, shotOf(p), 20).end;
    return { x, z };
}
