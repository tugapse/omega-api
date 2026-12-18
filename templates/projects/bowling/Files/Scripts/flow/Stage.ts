import type { BowlingGame } from "../gameplay/BowlingGame";
import { ThrowParams } from "../rules/throwing";

export type StageName = "menu" | "aim" | "approach" | "roll" | "settle" | "result" | "replay" | "sweep" | "over";

/** A moment of the turn. Only the current one is updated, and only it hears the player. */
export abstract class Stage {
    abstract readonly name: StageName;
    /** Seconds since it began. */
    protected time = 0;

    constructor(protected readonly game: BowlingGame) { }

    start(): void {
        this.time = 0;
        this.enter();
    }

    tick(dt: number): void {
        this.time += dt;
        this.update(dt);
    }

    protected enter(): void { }
    protected update(_dt: number): void { }
    leave(): void { }

    // What the player can do. Each stage answers only what makes sense in it.
    move(_dx: number): void { }
    turn(_angle: number): void { }
    aimAt(_x: number, _z: number): void { }
    bowl(_t: ThrowParams): void { }
    skip(): void { }
}
