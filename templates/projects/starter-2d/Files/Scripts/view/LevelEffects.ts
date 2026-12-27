import { ClassMetadata, ClassType, entity, ParticleSystemBehaviour, SceneEntity, ScriptBehaviour } from "omega-game-engine";
import { Level, LevelEvent } from "../level/Level";

/**
 * Shows particles where something happens. Each kind is a particle system in
 * an entity of its own: change how it looks there, in the inspector.
 */
export class LevelEffects extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelEffects", type: ClassType.EntityBehaviour, path: "Starter/View",
        description: "Shows particles for the coins, the enemies and the flags.",
    };

    @entity(ParticleSystemBehaviour) sparkles: SceneEntity | null = null;
    @entity(ParticleSystemBehaviour) drops: SceneEntity | null = null;
    @entity(ParticleSystemBehaviour) confetti: SceneEntity | null = null;

    protected override onReady(): void {
        this.own(this.need(Level).onEvent.on(({ type, entity }) => this.show(type, entity)));
    }

    private show(type: LevelEvent, at: SceneEntity): void {
        switch (type) {
            case "coin": return this.emit(this.sparkles, 10, at);
            case "heart":
            case "bigCoin": return this.emit(this.sparkles, 30, at);
            case "stomp":
            case "hurt": return this.emit(this.drops, 16, at);
            case "checkpoint": return this.emit(this.confetti, 40, at);
            case "won": return this.emit(this.confetti, 160, at);
        }
    }

    private emit(system: SceneEntity | null, amount: number, at: SceneEntity): void {
        const [x, y, z] = at.transform.worldPosition;
        system?.getBehaviour(ParticleSystemBehaviour)?.emit(amount, { origin: [x, y, z] });
    }
}
