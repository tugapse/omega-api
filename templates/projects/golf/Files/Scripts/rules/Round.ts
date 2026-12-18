import type { CpuSkill } from "./cpu";
import { GolfMatch } from "./match";
import { Mode, Stop } from "./modes";

export interface RoundSetup {
    mode: Mode;
    names: string[];
    cpu?: CpuSkill;
}

/** A game from its first stop to its last. It goes from scene to scene with the players. */
export class Round {
    private static arriving: Round | null = null;

    readonly match: GolfMatch;

    constructor(readonly setup: RoundSetup, readonly stops: Stop[]) {
        this.match = new GolfMatch(setup.names, stops.length, setup.mode.scoring, setup.cpu);
    }

    get mode(): Mode {
        return this.setup.mode;
    }

    /** Where the current turn is played. */
    get stop(): Stop {
        return this.stops[Math.min(this.match.turn, this.stops.length - 1)];
    }

    /** The same game from the start. */
    again(): Round {
        return new Round(this.setup, this.stops);
    }

    /** Leaves the round for the next scene to pick up. */
    travel(): void {
        Round.arriving = this;
    }

    /** The round that was on its way to a scene. Only one scene gets it. */
    static arrive(scene: string): Round | null {
        const round = Round.arriving;
        Round.arriving = null;
        return round?.stop.scene === scene ? round : null;
    }
}
