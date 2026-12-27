import { AudioEmitterBehaviour, ClassMetadata, ClassType, ScriptBehaviour } from "omega-game-engine";
import { Level } from "../level/Level";
import { PlayerController } from "../player/PlayerController";

/** Plays the clip of the Audio Emitter beside it named after what happens: "coin", "stomp", "jump"… (see LevelEvent). */
export class LevelSounds extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelSounds", type: ClassType.EntityBehaviour, path: "Starter/View",
        description: "Plays the clip of the Audio Emitter named after each thing that happens.",
    };

    protected override onReady(): void {
        const player = this.need(PlayerController);
        this.own(this.need(Level).onEvent.on(({ type }) => this.play(type)));
        this.own(player.onJump.on(() => this.play("jump")));
        this.own(player.onLand.on(() => this.play("land")));
    }

    private play(clip: string): void {
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour);
        if (emitter?.clips.some(({ name }) => name === clip)) emitter.play(clip, { pitch: 0.97 + Math.random() * 0.06 });
    }
}
