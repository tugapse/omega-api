import { Stage } from "./Stage";

/** The menu is open. */
export class MenuStage extends Stage {
    readonly name = "menu";

    protected override enter(): void {
        this.game.parts.golfer.rest();
    }
}

/** The scorecard is on the screen, until someone goes on. */
export class CardStage extends Stage {
    readonly name = "card";

    override skip(): void {
        // Not with the same press that ended the hole.
        if (this.time > 0.3) this.game.leaveCard();
    }
}

/** The game has ended: the final screen takes it from here. */
export class OverStage extends Stage {
    readonly name = "over";
}
