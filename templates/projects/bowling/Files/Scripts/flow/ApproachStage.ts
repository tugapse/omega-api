import type { BowlingGame } from "../gameplay/BowlingGame";
import { Vec3 } from "../core/Vec";
import { BALL } from "../rules/throwing";
import { Stage } from "./Stage";
import { Turn } from "./Turn";

/** The bowler walks up, until the arm reaches the release. */
export class ApproachStage extends Stage {
    readonly name = "approach";
    private _stopListening = () => { };

    constructor(game: BowlingGame, private readonly turnState: Turn) {
        super(game);
    }

    protected override enter(): void {
        const { bowler } = this.game.parts;
        this._stopListening = bowler.onRelease.on((hand) => this.release(hand));
        bowler.throw();
    }

    override leave(): void {
        this._stopListening();
    }

    /** The real ball takes over from the one in the hand. */
    private release(hand: Vec3): void {
        const { ball } = this.game.parts;
        ball.place(this.game.spot.x, Math.max(0.002, hand[1] - BALL.radius));
        ball.visible = true;
        ball.throw(this.turnState.throw);
        this.game.go("roll");
    }
}
