import type { BowlingGame } from "../gameplay/BowlingGame";
import { Stage } from "./Stage";
import { Turn } from "./Turn";

/** The result is on the screen; then a replay, the sweep, or the end. */
export class ResultStage extends Stage {
    readonly name = "result";

    constructor(game: BowlingGame, private readonly turnState: Turn) {
        super(game);
    }

    protected override update(): void {
        const wait = this.game.resultTime.value * (this.turnState.highlight ? 0.7 : 1);
        if (this.time > wait) this.next();
    }

    override skip(): void {
        // Not with the same press that bowled the ball.
        if (this.time > 0.2) this.next();
    }

    private next(): void {
        if (this.turnState.highlight) {
            this.turnState.highlight = false;
            this.game.go("replay");
        } else {
            this.game.go(this.game.match.isOver ? "over" : "sweep");
        }
    }
}
