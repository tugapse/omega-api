// What a roll is called on the screen.
import { ArcadeGame } from "./arcade";
import { NextRoll } from "./scoring";
import { ScoredGame } from "./match";
import { LEAVES, SparesGame } from "./spares";

export interface RollResult {
    title: string;
    notes: string[];
    /** All the pins with the first ball. */
    strike: boolean;
    /** The pins that were left, cleared. */
    spare: boolean;
    /** Worth seeing again in slow motion. */
    highlight: boolean;
}

/**
 * @param before The roll as it was about to be bowled.
 * @param pins How many it knocked down.
 * @param gutter Whether the ball went in a gutter.
 * @param game The player's game, with this roll already in it.
 * @param levelBefore The player's level before it (obstacle mode).
 */
export function rollResult(before: NextRoll, pins: number, gutter: boolean, game: ScoredGame, levelBefore = 0): RollResult {
    const strike = before.freshRack && pins === 10;
    const spare = !before.freshRack && pins === before.pinsLeft;
    const missed = gutter ? "Gutter" : "Missed";
    if (game instanceof SparesGame) {
        const leave = LEAVES[before.frame];
        const title = spare ? "Cleared!" : pins === 0 ? missed : `${pins} of ${before.pinsLeft}`;
        return { title, notes: [`+${spare ? leave.stars * 10 : pins} points`], strike, spare, highlight: spare && leave.stars >= 3 };
    }
    const title = strike ? "Strike!" : spare ? "Spare!" : pins === 0 ? missed : `${pins} ${pins === 1 ? "pin" : "pins"}`;
    return { title, notes: game instanceof ArcadeGame ? arcadeNotes(game, levelBefore) : [], strike, spare, highlight: strike };
}

function arcadeNotes(game: ArcadeGame, levelBefore: number): string[] {
    const notes: string[] = [];
    const roundOver = game.isOver || game.next?.roll === 0;
    if (roundOver) notes.push(`+${game.roundScores().at(-1)} points`);
    if (game.level > levelBefore) notes.push(`You reached level ${game.level}!`);
    return notes;
}
