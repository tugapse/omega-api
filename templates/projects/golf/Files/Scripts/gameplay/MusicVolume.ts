import { AudioEmitterBehaviour, ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { GolfGame } from "./GolfGame";

/** Lowers the music while the ball is on its way or the game is paused. */
export class MusicVolume extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "MusicVolume", type: ClassType.EntityBehaviour, path: "Golf/Sound",
        description: "Keeps this entity's music under the sounds of the game.",
    };

    volume = new NumberRange(0.4, 0, 1, 0.01);
    /** The share of it that stays while the ball moves. */
    whileMoving = new NumberRange(0.5, 0, 1, 0.01);

    constructor() {
        super("MusicVolume");
    }

    protected override onUpdate(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!, game = this.need(GolfGame);
        const quiet = game.paused || game.stage === "swing" || game.stage === "flight";
        const target = this.volume.value * (quiet ? this.whileMoving.value : 1);
        emitter.volume = Ease.lerp(emitter.volume, target, Ease.follow(quiet ? 3 : 0.8, dt));
    }
}
