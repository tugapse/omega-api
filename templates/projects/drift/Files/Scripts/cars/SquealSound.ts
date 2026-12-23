import { AudioEmitterBehaviour, ClassMetadata, ClassType, range } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame } from "../gameplay/RaceGame";

/** The player's tyres: the loop of the emitter beside it, louder the more the car slides. */
export class SquealSound extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "SquealSound", type: ClassType.EntityBehaviour, path: "Drift/Sound",
        description: "Plays this entity's squeal loop while the player slides.",
    };

    @range(0, 1, 0.01)
    volume = 0.35;

    constructor() {
        super("SquealSound");
    }

    protected override onUpdate(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
        const car = this.need(RaceField).player?.car.state;
        const sliding = !!car && this.need(RaceGame).isDriving && car.isDrifting;
        const slide = sliding ? Math.min(1, Math.abs(car.driftAngle) * 2) : 0;
        emitter.volume = Ease.lerp(emitter.volume, slide * this.volume, Ease.follow(14, dt));
        emitter.pitch = 0.9 + slide * 0.3;
    }
}
