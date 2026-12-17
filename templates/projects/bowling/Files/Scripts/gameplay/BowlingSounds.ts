import { AudioEmitterBehaviour, ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { BowlingGame } from "./BowlingGame";
import { Impact, Impacts } from "./Impacts";

/** At most this many hits at once: a strike is loud, not a wall of noise. */
const HITS_AT_ONCE = 4;

/** Plays the hits, the pinsetter and the jingles on the emitter beside it. */
export class BowlingSounds extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "BowlingSounds", type: ClassType.EntityBehaviour, path: "Bowling/Sound",
        description: "Plays this entity's sounds when the ball and pins hit, and at strikes and spares.",
    };

    private _emitter!: AudioEmitterBehaviour;
    private _hits = 0;

    constructor() {
        super("BowlingSounds");
    }

    protected override onStart(): void {
        this._emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
        const game = this.need(BowlingGame);
        this.own(this.need(Impacts).onImpact.on((impact) => this.hit(impact)));
        this.own(game.onReplayImpact.on((impact) => this.hit(impact, 0.75)));
        this.own(game.onSweep.on(() => this._emitter.play("pinsetter")));
        this.own(game.onResult.on((result) => {
            if (result.strike || result.spare) this._emitter.play(result.strike ? "strike" : "spare");
        }));
    }

    protected override onUpdate(): void {
        this._hits = 0;
    }

    private hit({ kind, strength }: Impact, pitch = 1): void {
        if (++this._hits > HITS_AT_ONCE) return;
        const vary = 0.9 + Math.random() * 0.2;
        if (kind === "strike" || kind === "thud") this._emitter.play("thud", { volume: strength * (kind === "thud" ? 1 : 0.6), pitch });
        if (kind === "thud") return;
        const volume = kind === "strike" ? Math.min(1, strength * 1.3) : strength;
        this._emitter.play("clack", { volume, pitch: pitch * vary * (kind === "deck" ? 0.8 : 1) });
    }
}
