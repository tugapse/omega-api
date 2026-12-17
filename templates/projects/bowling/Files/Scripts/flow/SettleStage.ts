import type { BowlingGame } from "../gameplay/BowlingGame";
import { rollResult } from "../rules/results";
import { Stage } from "./Stage";
import { Turn } from "./Turn";

/** The pins may still be falling: waits for them, then scores the roll. */
export class SettleStage extends Stage {
    readonly name = "settle";

    constructor(game: BowlingGame, private readonly turnState: Turn) {
        super(game);
    }

    protected override update(): void {
        const { ball, deck } = this.game.parts;
        this.game.onPins.emit();
        if ((this.time > 1.5 && ball.isStill && deck.isStill) || this.time > 5) this.score();
    }

    private score(): void {
        const { match, parts, next } = this.game;
        const { player } = match;
        const turn = this.turnState;
        parts.replay.endRecording();
        const level = this.game.levelOf(player.game);
        const pins = turn.standing.filter((pin) => pin.isDown).length;
        turn.passed = match.roll(pins);
        turn.levelUp = this.game.levelOf(player.game) > level;
        const result = rollResult(next, pins, turn.gutter, player.game, level);
        turn.highlight = this.game.replays && result.highlight && parts.replay.sinceImpact >= 0;
        this.game.onScore.emit();
        this.game.onResult.emit(result);
        this.game.go("result");
    }
}
