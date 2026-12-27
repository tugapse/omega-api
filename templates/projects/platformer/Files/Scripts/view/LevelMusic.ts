import { AudioEmitterBehaviour, ClassMetadata, ClassType, range, ScriptBehaviour } from "omega-game-engine";
import { Boss } from "../enemies/Boss";
import { LevelGame } from "../flow/LevelGame";

/** Plays the clip "level" of the Audio Emitter beside it, and "boss" during a fight. */
export class LevelMusic extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelMusic", type: ClassType.EntityBehaviour, path: "Platformer/View",
        description: "The music: the clip called \"level\", and the one called \"boss\" in a fight.",
    };

    /** Seconds from one tune to the other. */
    @range(0, 3, 0.1)
    fade = 0.6;
    private _playing = "";

    override update(_dt: number): void {
        const game = this.need(LevelGame);
        const wanted = game.stage === "over" || game.stage === "clear" ? "" : this.find(Boss)?.fighting ? "boss" : "level";
        if (wanted === this._playing) return;
        const emitter = this.parent.getBehaviour(AudioEmitterBehaviour);
        emitter?.stop(this.fade);
        this._playing = wanted;
        if (wanted) emitter?.play(wanted, { loop: true });
    }
}
