import { ClassMetadata, ClassType, entity, header, ParticleSystemBehaviour, range, SceneEntity, ScriptBehaviour, tooltip } from "omega-game-engine";
import { part } from "../core/parts";
import { BowlingGame } from "../gameplay/BowlingGame";
import { Impact, Impacts } from "../gameplay/Impacts";
import { Lane } from "../gameplay/Lane";

/** Each colour of the confetti: red, green and blue. */
const CONFETTI_COLORS = [[1, 0.24, 0.65], [1, 0.54, 0.12], [1, 0.82, 0.25], [0.18, 0.89, 1], [0.62, 0.36, 1]] as const;

/** How high over the pins the confetti starts, in metres. */
const CONFETTI_HEIGHT = 0.5;

/**
 * Shows particles when the ball hits the pins, and after strikes and spares.
 * Each effect is a particle system in an entity of its own: change how it
 * looks there, in the inspector. This script only decides when, where and how many.
 */
export class BowlingEffects extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "BowlingEffects", type: ClassType.EntityBehaviour, path: "Bowling/Effects",
        description: "Shows particles at the hits, and after strikes and spares.",
    };

    @header("Particle systems")
    @entity(ParticleSystemBehaviour) sparks: SceneEntity | null = null;
    @entity(ParticleSystemBehaviour) confetti: SceneEntity | null = null;

    @header("How many")
    @tooltip("The sparks of the hardest hit of the ball on a pin.")
    @range(0, 60, 1)
    hitSparks = 18;

    @range(0, 400, 10)
    strikeConfetti = 160;

    @range(0, 400, 10)
    spareConfetti = 70;

    protected override onStart(): void {
        const game = this.need(BowlingGame);
        this.own(this.need(Impacts).onImpact.on((impact) => this.showHit(impact)));
        // The replay has the same hits again.
        this.own(game.onReplayImpact.on((impact) => this.showHit(impact)));
        this.own(game.onResult.on(({ strike, spare }) => {
            if (strike || spare) this.throwConfetti(strike ? this.strikeConfetti : this.spareConfetti);
        }));
    }

    private showHit({ kind, strength, place }: Impact): void {
        if (kind !== "strike") return;
        part(this.sparks, ParticleSystemBehaviour).emit(Math.round(this.hitSparks * strength), { origin: place });
    }

    private throwConfetti(pieces: number): void {
        const confetti = part(this.confetti, ParticleSystemBehaviour), { headPin } = this.need(Lane);
        for (const [red, green, blue] of CONFETTI_COLORS) {
            confetti.emit(Math.round(pieces / CONFETTI_COLORS.length), { origin: [0, CONFETTI_HEIGHT, headPin], tint: [red, green, blue] });
        }
    }
}
