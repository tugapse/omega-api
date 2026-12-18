import { AudioEmitterBehaviour, ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame } from "../gameplay/RaceGame";
import { forwardSpeed } from "../rules/car";
import { revs } from "../rules/gears";

/** The player's engine: the loop of the emitter beside it, higher with the revs. */
export class EngineSound extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "EngineSound", type: ClassType.EntityBehaviour, path: "Drift/Sound",
        description: "Raises and lowers this entity's engine loop with the speed.",
    };

    /** The pitch of the loop at the lowest and at the highest revs. */
    lowPitch = new NumberRange(0.5, 0.1, 2, 0.05);
    highPitch = new NumberRange(1.9, 0.5, 4, 0.05);
    volume = new NumberRange(0.5, 0, 1, 0.01);

    constructor() {
        super("EngineSound");
    }

    protected override onUpdate(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!, game = this.need(RaceGame), car = this.need(RaceField).player?.car.state;
        const on = !!car && game.isDriving, level = car ? revs(Math.abs(forwardSpeed(car)) / car.spec.top) : 0;
        emitter.volume = Ease.lerp(emitter.volume, on ? this.volume.value * (0.5 + level * 0.5) : 0, Ease.follow(10, dt));
        emitter.pitch = Ease.lerp(emitter.pitch, Ease.lerp(this.lowPitch.value, this.highPitch.value, level), Ease.follow(18, dt));
    }
}
