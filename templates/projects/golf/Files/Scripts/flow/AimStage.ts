import { CpuPlan, thinkShot } from "../rules/cpu";
import { Swing } from "../rules/swing";
import { Stage } from "./Stage";

/** The computer looks at its ball, then takes the club back, then hits. Seconds. */
const CPU_THINKS_AT = 0.8, CPU_SWINGS_AT = 1.6, CPU_BACKSWING = 0.7;
/** Milliseconds of each frame it may think for. */
const CPU_FRAME = 5;

/** The player, or the computer, picks a club, aims and takes the club back. */
export class AimStage extends Stage {
    readonly name = "aim";
    private _plan: CpuPlan | null = null;
    private _thinking: ReturnType<typeof thinkShot> | null = null;

    protected override enter(): void {
        this._plan = this._thinking = null;
        this.game.stance.suggest();
        this.game.tendFlag();
        this.game.parts.golfer.visible = true;
        this.game.parts.marker.visible = true;
    }

    override leave(): void {
        this.game.parts.marker.visible = false;
        this.game.mapView = false;
    }

    private get mine(): boolean {
        return !this.game.player.cpu;
    }

    override turn(angle: number): void {
        if (this.mine) this.game.stance.turn(angle);
    }

    override changeClub(step: number): void {
        if (this.mine) this.game.stance.changeClub(step);
    }

    override takeBack(share: number | null): void {
        if (this.mine) this.game.stance.takeBack(share);
    }

    override swing(swing: Swing): void {
        if (this.mine) this.game.hit(swing);
    }

    override toggleMap(): void {
        if (this.mine) this.game.mapView = !this.game.mapView;
    }

    protected override update(): void {
        if (this.mine) return;
        if (this._plan) this.playPlan(this._plan);
        else if (this.time > CPU_THINKS_AT) this.think();
    }

    /** The computer's swing: back for a while, then the ball. */
    private playPlan({ swing }: CpuPlan): void {
        const back = (this.time - CPU_SWINGS_AT) / CPU_BACKSWING;
        if (back >= 1) this.game.hit(swing);
        else if (back > 0) this.game.stance.takeBack(back * swing.power);
    }

    /** A little every frame, until it knows what to play. */
    private think(): void {
        const { player, stance, parts } = this.game, until = performance.now() + CPU_FRAME;
        this._thinking ??= thinkShot(player.cpu!, this.game.target, parts.ball.spot, Math.random);
        let step = this._thinking.next();
        while (!step.done && performance.now() < until) step = this._thinking.next();
        if (!step.done) return;
        this._plan = step.value;
        stance.take(this._plan.club, this._plan.aim);
        // However long that took, the swing comes at its time.
        this.time = CPU_THINKS_AT;
    }
}
