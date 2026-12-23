import { AudioEmitterBehaviour, ClassMetadata, ClassType, range, tooltip } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { RaceGame } from "./RaceGame";

/** Lowers the music while the game is paused. */
export class MusicVolume extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "MusicVolume", type: ClassType.EntityBehaviour, path: "Drift/Sound",
        description: "Keeps this entity's music under the sounds of the race.",
    };

    @range(0, 1, 0.01)
    volume = 0.4;

    @tooltip("The share of the volume that stays while the game is paused.")
    @range(0, 1, 0.01)
    whilePaused = 0.35;

    constructor() {
        super("MusicVolume");
    }

    protected override onUpdate(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
        const paused = this.need(RaceGame).stage === "pause";
        const wanted = this.volume * (paused ? this.whilePaused : 1);
        emitter.volume = Ease.lerp(emitter.volume, wanted, Ease.follow(3, dt));
    }
}
