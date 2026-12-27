import type { CpuSkill } from "./cpu";
import type { Spot } from "./surfaces";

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

/** Where a player's ball waits for its next shot on this hole. */
export interface Lie {
    spot: Spot;
    /** How far that is from the flag. */
    metresLeft: number;
    /** The strokes taken so far. */
    strokes: number;
}

/**
 * One to four players on the same hole. Everyone plays a first shot, in order;
 * after that it is always the turn of the ball farthest from the flag. When all
 * have finished they move on, and the best on a hole starts the next one.
 */
export class GolfMatch {
    readonly players: GolfPlayer[];
    /** The player playing now, and the turn: a hole, a challenge or a ball. */
    current = 0;
    turn = 0;
    /** The par of the holes seen so far. */
    readonly pars: number[] = [];
    /** Who plays the first shots of this turn, from the first to the last. */
    private _order: number[];
    /** Each player's ball on this hole; nothing before their first shot. */
    private _lies: (Lie | undefined)[] = [];

    constructor(names: string[], readonly turns: number, readonly scoring: Scoring = "strokes", cpu?: CpuSkill) {
        this.players = names.map((name) => ({ name, scores: [] }));
        if (cpu) this.players.push({ name: "Computer", cpu, scores: [] });
        this._order = this.players.map((_, player) => player);
    }

    get player(): GolfPlayer {
        return this.players[this.current];
    }

    get isOver(): boolean {
        return this.turn >= this.turns;
    }

    /** The ball of the current player, or nothing before their first shot. */
    get lie(): Lie | undefined {
        return this._lies[this.current];
    }

    /** The balls of the others that are still on the hole. */
    get waiting(): { player: number; spot: Spot }[] {
        return this.stillPlaying().flatMap((player) => {
            const lie = this._lies[player];
            return lie && player !== this.current ? [{ player, spot: lie.spot }] : [];
        });
    }

    /** The current player's ball stopped short of the cup. Whose turn it is may change. */
    leaveBall(lie: Lie): void {
        this._lies[this.current] = lie;
        this.current = this.nextPlayer();
    }

    /** The current player is done. Who comes next: another player, all on the next turn, or nobody. */
    finish(score: number): "player" | "turn" | "over" {
        this.player.scores[this.turn] = this.scoring === "strokes" ? Math.min(MAX_STROKES, score) : score;
        if (this.stillPlaying().length) {
            this.current = this.nextPlayer();
            return "player";
        }
        this.startNextTurn();
        return this.isOver ? "over" : "turn";
    }

    private startNextTurn(): void {
        if (this.scoring === "strokes") this._order = this.bestFirst();
        this.current = this._order[0];
        this._lies = [];
        this.turn++;
    }

    /** The players by their strokes on this hole. With the same, they keep the order they had. */
    private bestFirst(): number[] {
        const strokes = (player: number) => this.players[player].scores[this.turn];
        return [...this._order].sort((a, b) => strokes(a) - strokes(b));
    }

    /** Whoever has not played yet, in order; then the farthest from the flag. */
    private nextPlayer(): number {
        const playing = this.stillPlaying();
        const first = this._order.find((player) => playing.includes(player) && !this._lies[player]);
        if (first !== undefined) return first;
        const metresLeft = (player: number) => this._lies[player]!.metresLeft;
        // As far as each other: the first of the list.
        return playing.reduce((farthest, player) => (metresLeft(player) > metresLeft(farthest) ? player : farthest));
    }

    /** The players without a score on this turn. */
    private stillPlaying(): number[] {
        return this.players.map((_, player) => player).filter((player) => this.players[player].scores.length <= this.turn);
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
