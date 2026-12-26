import { AudioEmitterBehaviour, ClassMetadata, ClassType, range, ScriptBehaviour, Smooth, tooltip } from "omega-game-engine";
import { GolfGame } from "./GolfGame";

/** Lowers the music while the ball is on its way or the game is paused. */
export class MusicVolume extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "MusicVolume", type: ClassType.EntityBehaviour, path: "Golf/Sound",
        description: "Keeps this entity's music under the sounds of the game.",
    };

    @range(0, 1, 0.01)
    volume = 0.4;

    @tooltip("The share of the volume that stays while the ball moves.")
    @range(0, 1, 0.01)
    whileMoving = 0.5;

    override update(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!, game = this.need(GolfGame);
        const quiet = game.paused || game.stage === "swing" || game.stage === "flight";
        const target = this.volume * (quiet ? this.whileMoving : 1);
        emitter.volume = Smooth.lerp(emitter.volume, target, Smooth.follow(quiet ? 3 : 0.8, dt));
    }
}
