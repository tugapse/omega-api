/** How long (s) each start light takes: three reds, then green. */
export const LIGHTS = { each: 0.8, count: 3 };

/** Checkpoints per lap: a lap counts once all of them are passed in order. */
export const CHECKPOINTS = 8;

export type RacePhase = "lights" | "racing" | "done";

export interface Race {
    laps: number;
    length: number;
    phase: RacePhase;
    /** Time since the lights started (s); the race clock is `clock - start`. */
    clock: number;
    start: number;
    /** Distance driven along the track since the start line (m), and the most of it reached. */
    covered: number;
    best: number;
    /** The last place along the track (m), to follow the car across the line. */
    along: number;
    /** Checkpoints passed (0 to CHECKPOINTS × laps). */
    checks: number;
    /** Each finished lap's time (s), and when the current lap began (race clock). */
    times: number[];
    lapStart: number;
    /** The race time when it finished (s). */
    total: number;
}

/** A race of `laps` laps; the car starts `behind` metres before the line (at `along`). */
export function makeRace(length: number, laps: number, along: number): Race {
    let covered = along;
    if (covered > length / 2) covered -= length;
    return { laps, length, phase: "lights", clock: 0, start: LIGHTS.each * (LIGHTS.count + 1), covered, best: covered, along, checks: 0, times: [], lapStart: 0, total: 0 };
}

/** The race clock (s): 0 until the green light. */
export const raceTime = (r: Race) => Math.max(0, r.clock - r.start);

/** How many reds are lit (0 to 3), and whether it is green. */
export function lights(r: Race): { red: number; green: boolean } {
    if (r.phase !== "lights") return { red: 0, green: r.clock - r.start < 1.2 };
    return { red: Math.min(LIGHTS.count, Math.floor(r.clock / LIGHTS.each)), green: false };
}

/** The lap being driven (1 to laps). */
export const currentLap = (r: Race) => Math.min(r.laps, r.times.length + 1);

/** Whether the car must wait (the lights are on). */
export const held = (r: Race) => r.phase === "lights";

export type RaceEvent = "go" | "lap" | "best" | "finish" | null;

/**
 * Moves the race on by `dt` with the car now at `along` (m along the track).
 * `lapBest` is the best lap to beat (for the 'best' event). Returns what happened.
 */
export function updateRace(r: Race, along: number, dt: number, lapBest = Infinity): RaceEvent {
    r.clock += dt;
    let step = along - r.along;
    if (step < -r.length / 2) step += r.length;
    if (step > r.length / 2) step -= r.length;
    r.along = along;
    if (r.phase === "lights") {
        if (r.clock >= r.start) { r.phase = "racing"; return "go"; }
        return null;
    }
    if (r.phase === "done") return null;
    r.covered += step;
    r.best = Math.max(r.best, r.covered);
    const every = r.length / CHECKPOINTS;
    let event: RaceEvent = null;
    while (r.checks < r.laps * CHECKPOINTS && r.best >= (r.checks + 1) * every) {
        r.checks++;
        if (r.checks % CHECKPOINTS === 0) {
            const t = raceTime(r);
            const lap = t - r.lapStart;
            const before = Math.min(lapBest, ...r.times);
            r.times.push(lap);
            r.lapStart = t;
            event = lap < before ? "best" : "lap";
            if (r.times.length >= r.laps) {
                r.phase = "done";
                r.total = t;
                return "finish";
            }
        }
    }
    return event;
}

/** The best lap so far in this race (Infinity before one). */
export const bestLap = (r: Race) => Math.min(Infinity, ...r.times);

/** The racers in race order (their indices): those finished by time, then the rest by how far round they are. */
export function standings(races: Race[]): number[] {
    return races.map((_, i) => i).sort((i, j) => {
        const a = races[i], b = races[j];
        const da = a.phase === "done", db = b.phase === "done";
        if (da && db) return a.total - b.total;
        if (da !== db) return da ? -1 : 1;
        return b.best - a.best;
    });
}
