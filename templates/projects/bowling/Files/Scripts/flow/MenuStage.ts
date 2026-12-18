import { Stage } from "./Stage";

/** Before a match: the bowler waits at the line behind the menu. */
export class MenuStage extends Stage {
    readonly name = "menu";

    protected override enter(): void {
        const { ball, bowler, guide } = this.game.parts;
        ball.visible = false;
        ball.place(0);
        bowler.ready(0);
        guide.hide();
    }
}
