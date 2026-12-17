import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { STEP } from "../rules/car";
import { DriftScore, makeScore, ScoreEvent, updateScore } from "../rules/driftScore";
import { Ghost, Recorder } from "../rules/ghost";
import { raceTime } from "../rules/race";
import { PlayerStep, RaceField } from "./RaceField";
import { RaceGame } from "./RaceGame";

export interface LapDone {
    time: number;
    /** Against the best lap there was, or null for the first one. */
    delta: number | null;
    /** Laps still to go. */
    left: number;
}

/** What the player does in a race: the drift points, the laps and the ghost of the best one. */
export class PlayerRun extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "PlayerRun", type: ClassType.EntityBehaviour, path: "Drift",
        description: "Counts the player's drifts, laps and best times.",
    };

    readonly onScore = new Signal<{ event: ScoreEvent; banked: number }>();
    readonly onGo = new Signal();
    readonly onLap = new Signal<LapDone>();
    readonly onFinish = new Signal();
    /** The car hit something at this speed (m/s). */
    readonly onHit = new Signal<number>();

    private _score = makeScore();
    private _ghost: Ghost | null = null;
    private readonly _recorder = new Recorder();

    constructor() {
        super("PlayerRun");
    }

    get score(): Readonly<DriftScore> {
        return this._score;
    }

    /** The best lap on this track, ever. */
    get ghost(): Ghost | null {
        return this._ghost;
    }

    protected override onStart(): void {
        const field = this.need(RaceField), game = this.need(RaceGame);
        this.own(field.onGrid.on(() => {
            this._score = makeScore();
            this._ghost = game.progress.ghost(game.trackName);
        }));
        this.own(field.onPlayerStep.on((step) => { if (game.isDriving) this.follow(step); }));
    }

    private follow({ racer, event, hit, wallHit }: PlayerStep): void {
        const { race, car: { state } } = racer;
        if (hit > 4) this.onHit.emit(hit);
        if (event === "go") {
            this._recorder.begin(0);
            this.onGo.emit();
        }
        if (race.phase === "lights") return;
        this.count(racer, wallHit);
        this._recorder.add(raceTime(race), state.x, state.y, state.heading);
        if (event === "lap" || event === "best" || event === "finish") this.finishLap(racer);
        if (event === "finish") this.onFinish.emit();
    }

    private count({ car }: PlayerStep["racer"], wallHit: number): void {
        const before = this._score.total, event = updateScore(this._score, car.state, wallHit, STEP);
        if (event) this.onScore.emit({ event, banked: this._score.total - before });
    }

    private finishLap({ race }: PlayerStep["racer"]): void {
        const time = race.times[race.times.length - 1], best = this._ghost?.time;
        if (best === undefined || time < best) {
            const game = this.need(RaceGame);
            this._ghost = this._recorder.finish(time);
            game.progress.keepGhost(game.trackName, this._ghost);
        }
        this._recorder.begin(raceTime(race));
        this.onLap.emit({ time, delta: best === undefined ? null : time - best, left: race.laps - race.times.length });
    }
}
