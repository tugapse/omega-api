import type { BowlingGame } from "../gameplay/BowlingGame";
import { CpuPlan, cpuWait, planThrow } from "../rules/cpu";
import { fixedDiscs, sweepDiscs } from "../rules/obstacleLanes";
import { BALL, ThrowParams } from "../rules/throwing";
import { Stage } from "./Stage";
import { Turn } from "./Turn";

/** The computer thinks for this long before it takes its spot, and bowls no sooner than this. Seconds. */
const CPU_STEPS_AT = 0.6, CPU_BOWLS_AT = 1.6;

/** The player, or the computer, takes a spot, aims and bowls. */
export class AimStage extends Stage {
    readonly name = "aim";
    private _cpu: { plan: CpuPlan; bowlAt: number; placed: boolean } | null = null;

    constructor(game: BowlingGame, private readonly turnState: Turn) {
        super(game);
    }

    protected override enter(): void {
        const { ball, bowler, course } = this.game.parts;
        ball.visible = false;
        bowler.ready(this.game.spot.x);
        course.rise();
        this.game.takeSpot();
        this._cpu = this.game.player.cpu ? this.planCpu() : null;
    }

    override leave(): void {
        this.game.parts.guide.hide();
    }

    override move(dx: number): void {
        if (!this._cpu) this.game.moveTo(this.game.spot.x + dx);
    }

    override turn(angle: number): void {
        if (!this._cpu) this.game.aim(this.game.spot.aim + angle);
    }

    override aimAt(x: number, z: number): void {
        // Too close to the ball to give a direction.
        if (this._cpu || z > BALL.startZ - 2) return;
        this.game.aim(Math.atan2(x - this.game.spot.x, BALL.startZ - z));
    }

    override bowl(t: ThrowParams): void {
        if (!this._cpu) this.throw(t);
    }

    protected override update(): void {
        const cpu = this._cpu;
        if (!cpu) return;
        if (!cpu.placed && this.time > CPU_STEPS_AT) {
            cpu.placed = true;
            this.game.moveTo(cpu.plan.x);
            this.game.aim(cpu.plan.aim);
        }
        if (this.time > cpu.bowlAt) this.throw(cpu.plan.throw);
    }

    private throw(t: ThrowParams): void {
        const angle = Math.min(0.1, Math.max(-0.1, this.game.spot.aim + t.angle));
        this.turnState.throw = { ...t, angle };
        this.turnState.standing = this.game.parts.deck.standing;
        this.game.onThrow.emit(this.turnState.throw);
        this.game.go("approach");
    }

    private planCpu() {
        const { deck, course, bowler } = this.game.parts;
        const skill = this.game.player.cpu!;
        const standing = deck.standing.map((pin) => ({ x: pin.position[0], z: pin.position[2] }));
        const plan = planThrow(skill, standing, Math.random, fixedDiscs(course.layout), sweepDiscs(course.layout));
        // Moving obstacles have to be out of the way when the ball gets there.
        const wait = cpuWait(skill, course.layout, course.clock, CPU_BOWLS_AT + bowler.releaseTime, plan, Math.random);
        return { plan, bowlAt: CPU_BOWLS_AT + wait, placed: false };
    }
}
