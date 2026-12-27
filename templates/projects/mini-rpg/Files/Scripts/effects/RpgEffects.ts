import { ClassMetadata, ClassType, entity, header, ParticleSystemBehaviour, range, SceneEntity, ScriptBehaviour, tooltip } from "omega-game-engine";
import { part } from "../core/parts";
import { RpgGame } from "../game/RpgGame";

/**
 * Shows particles when something is picked up, when the sword hits a slime
 * and when the chest opens. Each effect is a particle system in an entity of
 * its own: change how it looks there, in the inspector. This script only
 * decides when, where and how many.
 */
export class RpgEffects extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RpgEffects", type: ClassType.EntityBehaviour, path: "Mini RPG/Effects",
        description: "Shows particles for the pickups, the slimes and the chest.",
    };

    @header("Particle systems")
    @entity(ParticleSystemBehaviour) sparkles: SceneEntity | null = null;
    @entity(ParticleSystemBehaviour) slime: SceneEntity | null = null;
    @entity(ParticleSystemBehaviour) coins: SceneEntity | null = null;

    @header("How many")
    @range(0, 40, 1)
    pickupSparkles = 10;

    @range(0, 60, 1)
    hitDrops = 8;

    @tooltip("When the hit was the last one.")
    @range(0, 60, 1)
    beatenDrops = 24;

    @range(0, 60, 1)
    chestCoins = 24;

    protected override onStart(): void {
        const game = this.need(RpgGame);
        this.own(game.onPickup.on(({ x, y }) => this.emit(this.sparkles, this.pickupSparkles, x, y)));
        this.own(game.onSlimeHit.on(({ x, y, beaten }) => this.emit(this.slime, beaten ? this.beatenDrops : this.hitDrops, x, y)));
        this.own(game.onChest.on(({ x, y }) => this.emit(this.coins, this.chestCoins, x, y)));
    }

    private emit(system: SceneEntity | null, amount: number, x: number, y: number): void {
        part(system, ParticleSystemBehaviour).emit(amount, { origin: [x, y, 0] });
    }
}
