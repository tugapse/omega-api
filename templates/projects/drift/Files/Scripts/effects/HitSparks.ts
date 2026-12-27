import { ClassMetadata, ClassType, ParticleSystemBehaviour, range, ScriptBehaviour, tooltip } from "omega-game-engine";
import { PlayerRun } from "../gameplay/PlayerRun";
import { RaceField } from "../gameplay/RaceField";

/** Throws the sparks of this entity's particle system when the player's car hits something. */
export class HitSparks extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "HitSparks", type: ClassType.EntityBehaviour, path: "Drift/Effects",
        description: "Throws this entity's particles when the player hits something.",
    };

    @tooltip("Sparks for each metre a second of the hit.")
    @range(0, 10, 0.5)
    sparks = 3;

    protected override onStart(): void {
        this.own(this.need(PlayerRun).onHit.on((speed) => {
            const { x, y, vx, vy } = this.need(RaceField).player!.car.state;
            this.parent.getBehaviour(ParticleSystemBehaviour)!.emit(Math.round(speed * this.sparks), { origin: [x, 0.5, -y], push: [vx * 0.5, 1, -vy * 0.5] });
        }));
    }
}
