import { AudioEmitterBehaviour, ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame } from "../gameplay/RaceGame";
import { driftAngle } from "../rules/car";
import { isDrifting } from "../rules/driftScore";

/** The player's tyres: the loop of the emitter beside it, louder the more the car slides. */
export class SquealSound extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "SquealSound", type: ClassType.EntityBehaviour, path: "Drift/Sound",
        description: "Plays this entity's squeal loop while the player slides.",
    };

    volume = new NumberRange(0.35, 0, 1, 0.01);

    constructor() {
        super("SquealSound");
    }

    protected override onUpdate(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!, car = this.need(RaceField).player?.car.state;
        const slide = car && this.need(RaceGame).isDriving && isDrifting(car) ? Math.min(1, Math.abs(driftAngle(car)) * 2) : 0;
        emitter.volume = Ease.lerp(emitter.volume, slide * this.volume.value, Ease.follow(14, dt));
        emitter.pitch = 0.9 + slide * 0.3;
    }
}
