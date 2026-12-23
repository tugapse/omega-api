import { AudioEmitterBehaviour, ClassMetadata, ClassType, range, ScriptBehaviour, Smooth } from "omega-game-engine";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame } from "../gameplay/RaceGame";

/** The player's tyres: the loop of the emitter beside it, louder the more the car slides. */
export class SquealSound extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "SquealSound", type: ClassType.EntityBehaviour, path: "Drift/Sound",
        description: "Plays this entity's squeal loop while the player slides.",
    };

    @range(0, 1, 0.01)
    volume = 0.35;

    override update(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
        const car = this.need(RaceField).player?.car.state;
        const sliding = !!car && this.need(RaceGame).isDriving && car.isDrifting;
        const slide = sliding ? Math.min(1, Math.abs(car.driftAngle) * 2) : 0;
        emitter.volume = Smooth.lerp(emitter.volume, slide * this.volume, Smooth.follow(14, dt));
        emitter.pitch = 0.9 + slide * 0.3;
    }
}
