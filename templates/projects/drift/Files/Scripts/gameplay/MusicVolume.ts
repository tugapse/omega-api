import { AudioEmitterBehaviour, ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { RaceGame } from "./RaceGame";

/** Lowers the music while the game is paused. */
export class MusicVolume extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "MusicVolume", type: ClassType.EntityBehaviour, path: "Drift/Sound",
        description: "Keeps this entity's music under the sounds of the race.",
    };

    volume = new NumberRange(0.4, 0, 1, 0.01);
    /** The share of it that stays in the pause. */
    whilePaused = new NumberRange(0.35, 0, 1, 0.01);

    constructor() {
        super("MusicVolume");
    }

    protected override onUpdate(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!, paused = this.need(RaceGame).stage === "pause";
        emitter.volume = Ease.lerp(emitter.volume, this.volume.value * (paused ? this.whilePaused.value : 1), Ease.follow(3, dt));
    }
}
