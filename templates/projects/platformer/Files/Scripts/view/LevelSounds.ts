import { AudioEmitterBehaviour, ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { LevelGame } from "../flow/LevelGame";
import { Level } from "../level/Level";

/**
 * Plays the sound of what happens. The clips of the Audio Emitter beside it
 * are named after the events (see LevelEvent): "jump", "coin", "bossHit"…
 * "gameOver" is for when no lives are left.
 */
export class LevelSounds extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelSounds", type: ClassType.EntityBehaviour, path: "Platformer/View",
        description: "Plays the clip of the Audio Emitter named after each thing that happens.",
    };

    constructor() {
        super("LevelSounds");
    }

    protected override onReady(): void {
        this.own(this.need(Level)._happened.on(({ type }) => this.play(type)));
        this.own(this.need(LevelGame)._changed.on((stage) => {
            if (stage === "over") this.play("gameOver");
        }));
    }

    play(clip: string): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour);
        if (emitter?.clips.some((c) => c.name === clip)) emitter.play(clip, { pitch: 0.97 + Math.random() * 0.06 });
    }
}
