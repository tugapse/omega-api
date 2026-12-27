import type { BowlingGame } from "../gameplay/BowlingGame";
import { Stage } from "./Stage";
import { Turn } from "./Turn";

/** The pinsetter clears the deck, and the lane changes if the next player's is another. */
export class SweepStage extends Stage {
    readonly name = "sweep";
    private _stopListening: (() => void)[] = [];

    constructor(game: BowlingGame, private readonly turnState: Turn) {
        super(game);
    }

    protected override enter(): void {
        const { ball, sweeper, course } = this.game.parts;
        if (this.turnState.passed) this.game.passTurn();
        else if (this.turnState.levelUp) this.game.announceLevel();
        ball.place(this.game.spot.x);
        ball.visible = false;
        const layout = this.game.laneLayout;
        const changes = JSON.stringify(layout) !== JSON.stringify(course.layout);
        if (changes) course.sink();
        this._stopListening = [
            sweeper.onCleared.on(() => { if (changes) void course.build(layout); }),
            sweeper.onDone.on(() => this.done()),
        ];
        const { freshRack, rack } = this.game.next;
        sweeper.sweep({ fresh: freshRack || !!rack, rack: rack?.map((index) => index + 1) });
        this.game.onSweep.emit();
    }

    override leave(): void {
        for (const stop of this._stopListening) stop();
    }

    private done(): void {
        this.game.onPins.emit();
        this.game.go("aim");
    }
}
