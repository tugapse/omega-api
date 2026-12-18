import type { CpuSkill } from "./cpu";

export const MAX_PLAYERS = 4;
/** A hole ends at this many strokes, even with the ball out of the cup. */
export const MAX_STROKES = 10;

/** What counts: strokes and metres are best low, points are best high. */
export type Scoring = "strokes" | "metres" | "points";

export interface GolfPlayer {
    name: string;
    cpu?: CpuSkill;
    /** The score of each turn so far. */
    scores: number[];
}

/** One to four players: each plays the hole in turn, then all move on to the next. */
export class GolfMatch {
    readonly players: GolfPlayer[];
    /** The player playing now, and the turn: a hole, a challenge or a ball. */
    current = 0;
    turn = 0;
    /** The par of the holes seen so far. */
    readonly pars: number[] = [];

    constructor(names: string[], readonly turns: number, readonly scoring: Scoring = "strokes", cpu?: CpuSkill) {
        this.players = names.map((name) => ({ name, scores: [] }));
        if (cpu) this.players.push({ name: "Computer", cpu, scores: [] });
    }

    get player(): GolfPlayer {
        return this.players[this.current];
    }

    get isOver(): boolean {
        return this.turn >= this.turns;
    }

    /** The current player is done. Who comes next: another player, all on the next turn, or nobody. */
    finish(score: number): "player" | "turn" | "over" {
        this.player.scores[this.turn] = this.scoring === "strokes" ? Math.min(MAX_STROKES, score) : score;
        if (++this.current < this.players.length) return "player";
        this.current = 0;
        this.turn++;
        return this.isOver ? "over" : "turn";
    }

    total(player: GolfPlayer): number {
        return player.scores.reduce((sum, score) => sum + score, 0);
    }

    /** Strokes over par on the holes this player has finished. */
    toPar(player: GolfPlayer): number {
        return player.scores.reduce((sum, score, i) => sum + score - (this.pars[i] ?? 0), 0);
    }

    /** The players from best to worst; with the same score, in playing order. */
    ranking(): GolfPlayer[] {
        const sign = this.scoring === "points" ? -1 : 1;
        return [...this.players].sort((a, b) => sign * (this.total(a) - this.total(b)));
    }
}
