import { Cup, CupRace, CUPS } from "./Cup";

/** A cup being played. Racer 0 is the player and the others are the rivals, in their order. */
export class Championship {
    readonly points = [0, ...Cup.RIVALS.map(() => 0)];
    private readonly _results: number[][] = [];

    constructor(readonly index: number) { }

    get cup(): Cup {
        return CUPS[this.index];
    }

    /** Races done. */
    get done(): number {
        return this._results.length;
    }

    get isOver(): boolean {
        return this.done >= this.cup.races.length;
    }

    /** The race to play now. */
    get race(): CupRace {
        return this.cup.races[Math.min(this.done, this.cup.races.length - 1)];
    }

    /** Adds the order in which the racers finished. */
    add(order: number[]): void {
        order.forEach((racer, place) => { this.points[racer] += Cup.POINTS[place] ?? 0; });
        this._results.push([...order]);
    }

    /** The racers by points; between equals, the better last race wins. */
    table(): number[] {
        const last = this._results[this._results.length - 1] ?? [];
        return this.points.map((_, i) => i).sort((a, b) => this.points[b] - this.points[a] || last.indexOf(a) - last.indexOf(b));
    }

    /** The player's place, from 1. */
    get place(): number {
        return this.table().indexOf(0) + 1;
    }
}
