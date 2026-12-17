import { Stage } from "./Stage";

/** The roll again, in slow motion. Continue skips it. */
export class ReplayStage extends Stage {
    readonly name = "replay";

    protected override enter(): void {
        this.game.parts.replay.play();
    }

    override leave(): void {
        this.game.parts.replay.stop();
    }

    protected override update(): void {
        if (!this.game.parts.replay.isPlaying) this.skip();
    }

    override skip(): void {
        this.game.go(this.game.match.isOver ? "over" : "sweep");
    }
}
