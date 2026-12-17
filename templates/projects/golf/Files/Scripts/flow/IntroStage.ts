import { Stage } from "./Stage";

/** The camera flies over the hole, from the flag back to the tee. */
export class IntroStage extends Stage {
    readonly name = "intro";

    protected override enter(): void {
        this.game.parts.golfer.visible = false;
        this.game.onIntro.emit(0);
    }

    protected override update(): void {
        const length = this.game.introTime.value;
        this.game.onIntro.emit(Math.min(1, this.time / length));
        if (this.time > length + 0.4) this.game.go("aim");
    }

    override skip(): void {
        if (this.time > 0.3) this.game.go("aim");
    }
}
