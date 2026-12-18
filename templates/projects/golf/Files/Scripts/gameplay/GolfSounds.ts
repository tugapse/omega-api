import { AudioEmitterBehaviour, ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { ClubId } from "../rules/clubs";
import { GolfBall } from "./GolfBall";
import { GolfGame } from "./GolfGame";

/** The clip of each club at the ball. */
const STRIKES: Record<ClubId, string> = { driver: "wood", wood: "wood", iron: "iron", wedge: "iron", putter: "putt" };
const JOYS = ["", "", "good", "great", "best"];

/** Plays the swings, the ball and the jingles on the emitter beside it. */
export class GolfSounds extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfSounds", type: ClassType.EntityBehaviour, path: "Golf/Sound",
        description: "Plays this entity's sounds for the swings, the ball and the results.",
    };

    constructor() {
        super("GolfSounds");
    }

    protected override onStart(): void {
        const game = this.need(GolfGame), ball = this.need(GolfBall);
        let power = 0;
        this.own(game.onHit.on((hit) => {
            power = hit.power;
            if (game.stance.club !== "putter") this.play("swing", 0.3 + 0.7 * power);
        }));
        this.own(game.onStage.on((stage) => { if (stage === "flight") this.play(STRIKES[game.stance.club], 0.4 + 0.6 * power); }));
        this.own(ball.onLand.on(({ surface, speed }) => {
            if (surface === "water") return;
            const soft = surface === "sand" || surface === "rough";
            this.play(soft ? "soft" : "land", Math.min(1, speed / 20));
        }));
        this.own(ball.onTrunk.on(() => this.play("trunk")));
        this.own(ball.onLeaves.on(() => this.play("leaves")));
        this.own(ball.onStopped.on(({ phase }) => {
            if (phase === "holed") this.play("cup");
            if (phase === "water") this.play("splash");
            if (phase === "water" || phase === "out") this.play("miss");
        }));
        this.own(game.onResult.on(({ joy }) => { if (JOYS[joy]) this.play(JOYS[joy]); }));
    }

    private play(name: string, volume = 1): void {
        this.parent.getBehaviour(AudioEmitterBehaviour)?.play(name, { volume });
    }
}
