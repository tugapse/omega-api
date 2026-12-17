import { AudioEmitterBehaviour, ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { lights } from "../rules/race";
import { PlayerRun } from "./PlayerRun";
import { RaceField } from "./RaceField";
import { RaceGame } from "./RaceGame";

/** Plays the lights, the knocks, the drifts and the laps on the emitter beside it. */
export class RaceSounds extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceSounds", type: ClassType.EntityBehaviour, path: "Drift/Sound",
        description: "Plays this entity's sounds for what happens in the race.",
    };

    private _reds = 0;
    /** Seconds until a knock can sound again: leaning on a wall is one knock. */
    private _quiet = 0;

    constructor() {
        super("RaceSounds");
    }

    protected override onStart(): void {
        const run = this.need(PlayerRun), game = this.need(RaceGame);
        this.own(run.onGo.on(() => this.play("go")));
        this.own(run.onScore.on(({ event }) => { if (event) this.play(event); }));
        this.own(run.onLap.on(({ delta, left }) => { if (left) this.play(delta !== null && delta < 0 ? "record" : "lap"); }));
        this.own(run.onHit.on((speed) => this.knock(speed)));
        this.own(game.onResult.on(({ place }) => this.play(place === 1 ? "win" : "finish")));
    }

    private play(name: string, volume = 1): void {
        this.parent.getBehaviour(AudioEmitterBehaviour)?.play(name, { volume });
    }

    private knock(speed: number): void {
        if (this._quiet > 0) return;
        this._quiet = 0.25;
        this.play(speed > 9 ? "crash" : "bump", Math.min(1, speed / 12));
    }

    protected override onUpdate(dt: number): void {
        this._quiet -= dt;
        const race = this.need(RaceField).player?.race, reds = race && this.need(RaceGame).isDriving ? lights(race).red : 0;
        if (reds > this._reds) this.play("beep");
        this._reds = reds;
    }
}
