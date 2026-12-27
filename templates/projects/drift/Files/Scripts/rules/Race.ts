export type RacePhase = "lights" | "racing" | "done";

/** What a step of the race brought: the green light, a lap, a lap record, the flag. */
export type RaceEvent = "go" | "lap" | "best" | "finish" | null;

/** One car's race: the start lights, the laps and the times. */
export class Race {
    /** How long (s) each start light takes: three reds, then green. */
    static readonly LIGHT_TIME = 0.8;
    static readonly LIGHT_COUNT = 3;
    /** Checkpoints per lap: a lap counts once all of them are passed in order. */
    static readonly CHECKPOINTS = 8;

    phase: RacePhase = "lights";
    /** Seconds since the lights came on. */
    clock = 0;
    /** Distance driven along the track since the start line (m), and the most of it reached. */
    covered: number;
    best: number;
    /** Checkpoints passed (0 to CHECKPOINTS × laps). */
    checks = 0;
    /** Each finished lap's time (s), and when the lap being driven began (race time). */
    readonly times: number[] = [];
    lapStart = 0;
    /** The race time when it finished (s). */
    total = 0;
    /** The last place along the track (m), to follow the car across the line. */
    private _along: number;

    /** A race of `laps` laps round a track of `length` m, for a car `along` m from the start line. */
    constructor(readonly length: number, readonly laps: number, along: number) {
        // A car on the grid is behind the line, not almost a lap ahead.
        this.covered = along > length / 2 ? along - length : along;
        this.best = this.covered;
        this._along = along;
    }

    /** When the green light comes on (s after the lights). */
    get start(): number {
        return Race.LIGHT_TIME * (Race.LIGHT_COUNT + 1);
    }

    /** The race clock (s): 0 until the green light. */
    get time(): number {
        return Math.max(0, this.clock - this.start);
    }

    /** The time of the lap being driven (s). */
    get lapTime(): number {
        return this.time - this.lapStart;
    }

    /** The lap being driven, 1 to `laps`. */
    get lap(): number {
        return Math.min(this.laps, this.times.length + 1);
    }

    /** The cars must wait: the lights are on. */
    get isHeld(): boolean {
        return this.phase === "lights";
    }

    get isDone(): boolean {
        return this.phase === "done";
    }

    /** How many red lights are lit (0 to 3), and whether it is green (for a moment after the start). */
    get lights(): { red: number; green: boolean } {
        if (this.phase !== "lights") return { red: 0, green: this.clock - this.start < 1.2 };
        return { red: Math.min(Race.LIGHT_COUNT, Math.floor(this.clock / Race.LIGHT_TIME)), green: false };
    }

    /** The best lap so far (Infinity before the first). */
    get bestLap(): number {
        return Math.min(Infinity, ...this.times);
    }

    /**
     * Moves the race on by `dt` with the car now at `along` (m along the track).
     * `lapToBeat` is the record a lap must beat to be a 'best'.
     */
    update(along: number, dt: number, lapToBeat = Infinity): RaceEvent {
        this.clock += dt;
        const step = this.stepFrom(along);
        if (this.phase === "lights") {
            if (this.clock < this.start) return null;
            this.phase = "racing";
            return "go";
        }
        if (this.phase === "done") return null;
        this.covered += step;
        this.best = Math.max(this.best, this.covered);
        return this.passCheckpoints(lapToBeat);
    }

    /** The racers in race order (their indices): those finished by time, then the rest by how far round they are. */
    static standings(races: readonly Race[]): number[] {
        return races.map((_, i) => i).sort((i, j) => {
            const a = races[i], b = races[j];
            if (a.isDone && b.isDone) return a.total - b.total;
            if (a.isDone !== b.isDone) return a.isDone ? -1 : 1;
            return b.best - a.best;
        });
    }

    /** How far the car moved along the track since the last step, across the line too. */
    private stepFrom(along: number): number {
        let step = along - this._along;
        if (step < -this.length / 2) step += this.length;
        if (step > this.length / 2) step -= this.length;
        this._along = along;
        return step;
    }

    private passCheckpoints(lapToBeat: number): RaceEvent {
        const every = this.length / Race.CHECKPOINTS;
        let event: RaceEvent = null;
        while (this.checks < this.laps * Race.CHECKPOINTS && this.best >= (this.checks + 1) * every) {
            this.checks++;
            if (this.checks % Race.CHECKPOINTS !== 0) continue;
            event = this.finishLap(lapToBeat);
            if (event === "finish") return event;
        }
        return event;
    }

    private finishLap(lapToBeat: number): RaceEvent {
        const lap = this.time - this.lapStart, record = Math.min(lapToBeat, this.bestLap);
        this.times.push(lap);
        this.lapStart = this.time;
        if (this.times.length < this.laps) return lap < record ? "best" : "lap";
        this.phase = "done";
        this.total = this.time;
        return "finish";
    }
}
