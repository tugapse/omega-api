import { Stage } from "./Stage";

/** The club is on its way to the ball. */
export class SwingStage extends Stage {
    readonly name = "swing";
}

/** The ball flies, bounces and rolls. */
export class FlightStage extends Stage {
    readonly name = "flight";
}

/** What became of the shot is on the screen. */
export class ResultStage extends Stage {
    readonly name = "result";

    protected override update(): void {
        // The computer does not wait to be told.
        if (this.time > (this.game.player.cpu ? 1.6 : this.game.resultTime.value)) this.game.goOn();
    }

    override skip(): void {
        if (this.time > 0.4) this.game.goOn();
    }
}
