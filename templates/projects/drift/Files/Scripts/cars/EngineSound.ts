import { AudioEmitterBehaviour, ClassMetadata, ClassType, header, range } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame } from "../gameplay/RaceGame";
import { Gearbox } from "../rules/Gearbox";

/** The player's engine: the loop of the emitter beside it, higher with the revs. */
export class EngineSound extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "EngineSound", type: ClassType.EntityBehaviour, path: "Drift/Sound",
        description: "Raises and lowers this entity's engine loop with the speed.",
    };

    @header("Sound")
    @range(0, 1, 0.01)
    volume = 0.5;

    @header("Pitch")
    @range(0.1, 2, 0.05)
    lowPitch = 0.5;

    @range(0.5, 4, 0.05)
    highPitch = 1.9;

    constructor() {
        super("EngineSound");
    }

    protected override onUpdate(dt: number): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
        const car = this.need(RaceField).player?.car.state;
        const on = !!car && this.need(RaceGame).isDriving;
        const revs = car ? Gearbox.revs(Math.abs(car.forwardSpeed) / car.spec.topSpeed) : 0;
        emitter.volume = Ease.lerp(emitter.volume, on ? this.volume * (0.5 + revs * 0.5) : 0, Ease.follow(10, dt));
        emitter.pitch = Ease.lerp(emitter.pitch, Ease.lerp(this.lowPitch, this.highPitch, revs), Ease.follow(18, dt));
    }
}
