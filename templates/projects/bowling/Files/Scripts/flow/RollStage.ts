import type { BowlingGame } from "../gameplay/BowlingGame";
import { Stage } from "./Stage";
import { Turn } from "./Turn";

/** The ball is on its way, until it drops into the pit or stops. */
export class RollStage extends Stage {
    readonly name = "roll";

    constructor(game: BowlingGame, private readonly turnState: Turn) {
        super(game);
    }

    protected override enter(): void {
        const { ball, deck, course, replay } = this.game.parts;
        this.turnState.gutter = false;
        replay.record([ball.parent, ...deck.pins.map((pin) => pin.parent), ...course.entities]);
    }

    protected override update(): void {
        const { ball, lane } = this.game.parts;
        const [x, y, z] = ball.position;
        if (Math.abs(x) > lane.halfWidth + 0.03 && z > lane.headPin) this.turnState.gutter = true;
        this.game.onPins.emit();
        const gone = z < lane.deckEnd - 0.2 || y < -0.2;
        const stuck = this.time > 10 || (this.time > 1 && ball.speed < 0.05);
        if (gone || stuck) this.game.go("settle");
    }
}
