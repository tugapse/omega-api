import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { CarPhysics } from "../rules/CarPhysics";
import { DriftScore, ScoreEvent } from "../rules/DriftScore";
import { Ghost, GhostRecorder } from "../rules/Ghost";
import { PlayerStep, RaceField } from "./RaceField";
import { RaceGame } from "./RaceGame";
import { Racer } from "./Racer";

/** A lap the player finished. */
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

    private _score = new DriftScore();
    private _ghost: Ghost | null = null;
    private readonly _recorder = new GhostRecorder();

    constructor() {
        super("PlayerRun");
    }

    get score(): DriftScore {
        return this._score;
    }

    /** The best lap on this track, ever. */
    get ghost(): Ghost | null {
        return this._ghost;
    }

    protected override onStart(): void {
        const field = this.need(RaceField), game = this.need(RaceGame);
        this.own(field.onGrid.on(() => this.reset()));
        this.own(field.onPlayerStep.on((step) => {
            if (game.isDriving) this.follow(step);
        }));
    }

    private reset(): void {
        const game = this.need(RaceGame);
        this._score = new DriftScore();
        this._ghost = game.progress.ghost(game.trackName);
    }

    private follow(step: PlayerStep): void {
        const racer = step.racer, race = racer.race;
        if (step.hit > 4) this.onHit.emit(step.hit);
        if (step.event === "go") {
            this._recorder.begin(0);
            this.onGo.emit();
        }
        if (race.isHeld) return;
        this.count(racer, step.wallHit);
        this._recorder.add(race.time, racer.car.state);
        if (step.event === "lap" || step.event === "best" || step.event === "finish") this.finishLap(racer);
        if (step.event === "finish") this.onFinish.emit();
    }

    private count(racer: Racer, wallHit: number): void {
        const before = this._score.total;
        const event = this._score.update(racer.car.state, wallHit, CarPhysics.STEP);
        if (event) this.onScore.emit({ event, banked: this._score.total - before });
    }

    private finishLap(racer: Racer): void {
        const race = racer.race, time = race.times[race.times.length - 1], best = this._ghost?.time;
        if (best === undefined || time < best) {
            const game = this.need(RaceGame);
            this._ghost = this._recorder.finish(time);
            game.progress.keepGhost(game.trackName, this._ghost);
        }
        this._recorder.begin(race.time);
        this.onLap.emit({ time, delta: best === undefined ? null : time - best, left: race.laps - race.times.length });
    }
}
