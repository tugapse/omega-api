// The spare challenge, with no engine: ten hard leaves to clear with one ball
// each, from a lone centre pin to the 7-10 split. Clearing a leave scores its
// stars × 10; missing it scores the pins knocked down.

import { ScoredGame } from "./match";

export interface Leave {
    /** Pins standing, numbered 1–10 as on the scoreboard. */
    pins: number[];
    /** What bowlers call it. */
    name: string;
    /** Difficulty, 1–5. */
    stars: number;
}

export const LEAVES: Leave[] = [
    { pins: [5], name: "the 5 pin", stars: 1 },
    { pins: [1, 2, 4, 7], name: "the left line", stars: 1 },
    { pins: [1, 3, 6, 10], name: "the right line", stars: 1 },
    { pins: [2, 4, 5, 8], name: "the left bucket", stars: 2 },
    { pins: [3, 5, 6, 9], name: "the right bucket", stars: 2 },
    { pins: [2, 7], name: "the 2-7", stars: 3 },
    { pins: [3, 10], name: "the 3-10", stars: 3 },
    { pins: [10], name: "the 10 pin", stars: 3 },
    { pins: [7], name: "the 7 pin", stars: 3 },
    { pins: [7, 10], name: "the 7-10", stars: 5 },
];

/** Points for a try: the stars × 10 when cleared, else the pins knocked down. */
export function leavePoints(leave: Leave, pins: number): number {
    return pins >= leave.pins.length ? leave.stars * 10 : pins;
}

export class SparesGame implements ScoredGame {
    private readonly _tries: number[] = [];

    get rolls(): readonly number[] {
        return this._tries;
    }

    /** The leave being played, or null when the challenge is over. */
    get leave(): Leave | null {
        return LEAVES[this._tries.length] ?? null;
    }

    get next() {
        const leave = this.leave;
        if (!leave) return null;
        return { frame: this._tries.length, roll: 0, freshRack: false, pinsLeft: leave.pins.length, rack: leave.pins.map((p) => p - 1) };
    }

    get isOver(): boolean {
        return this._tries.length >= LEAVES.length;
    }

    /** How many leaves were cleared. */
    get cleared(): number {
        return this._tries.filter((pins, i) => pins >= LEAVES[i].pins.length).length;
    }

    roll(pins: number): void {
        const leave = this.leave;
        if (!leave) return;
        this._tries.push(Math.max(0, Math.min(leave.pins.length, Math.round(pins))));
    }

    get score(): number {
        return this._tries.reduce((s, pins, i) => s + leavePoints(LEAVES[i], pins), 0);
    }

    /** One box per leave: "/" when cleared, else the pins knocked down; the running total under it. */
    frames() {
        let total = 0;
        return LEAVES.map((leave, i) => {
            const pins = this._tries[i];
            if (pins === undefined) return { marks: i === 9 ? ['', '', ''] : ['', ''], total: null };
            total += leavePoints(leave, pins);
            const mark = pins >= leave.pins.length ? '/' : pins === 0 ? '-' : String(pins);
            return { marks: i === 9 ? ['', mark, ''] : ['', mark], total };
        });
    }
}
