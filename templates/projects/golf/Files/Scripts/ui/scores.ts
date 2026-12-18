import type { GolfMatch, GolfPlayer } from "../rules/match";
import { MISS_METRES } from "../rules/modes";
import { formatToPar } from "../rules/score";

/** A player's total as the game counts it. `toPar`: strokes against par instead of their number. */
export function formatScore(match: GolfMatch, player: GolfPlayer, toPar = false): string {
    const total = match.total(player);
    if (match.scoring === "metres") return `${total.toFixed(1)} m`;
    if (match.scoring === "points") return `${total} pts`;
    return toPar ? formatToPar(match.toPar(player)) : String(total);
}

/** Whether a turn went well (1), badly (-1) or neither. */
export function grade(match: GolfMatch, score: number, turn: number): number {
    if (match.scoring === "metres") return score < 3 ? 1 : score >= MISS_METRES ? -1 : 0;
    if (match.scoring === "points") return score >= 50 ? 1 : score ? 0 : -1;
    return Math.sign(match.pars[turn] - score);
}
