import { AudioEmitterBehaviour, ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { BowlingGame } from "./BowlingGame";

/** Lowers the music while the ball is on its way, so the pins are heard. */
export class MusicVolume extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "MusicVolume", type: ClassType.EntityBehaviour, path: "Bowling/Sound",
        description: "Keeps this entity's music under the sounds of the game.",
    };

    volume = new NumberRange(0.5, 0, 1, 0.01);
    /** The share of it that stays while the ball rolls. */
    whileRolling = new NumberRange(0.45, 0, 1, 0.01);

    private _emitter!: AudioEmitterBehaviour;
    private _game!: BowlingGame;

    constructor() {
        super("MusicVolume");
    }

    protected override onStart(): void {
        this._emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
        this._game = this.need(BowlingGame);
    }

    protected override onUpdate(dt: number): void {
        const quiet = this._game.paused || ["roll", "settle", "replay"].includes(this._game.stage);
        const target = this.volume.value * (quiet ? this.whileRolling.value : 1);
        this._emitter.volume = Ease.lerp(this._emitter.volume, target, Ease.follow(quiet ? 3 : 0.8, dt));
    }
}
