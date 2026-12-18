import type { GolfGame } from "../gameplay/GolfGame";
import type { Swing } from "../rules/swing";

export type StageName = "menu" | "intro" | "aim" | "swing" | "flight" | "result" | "card" | "over";

/** A moment of the game. Only the current one is updated, and only it hears the player. */
export abstract class Stage {
    abstract readonly name: StageName;
    /** Seconds since it began. */
    protected time = 0;

    constructor(protected readonly game: GolfGame) { }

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
    turn(_angle: number): void { }
    changeClub(_step: number): void { }
    takeBack(_share: number | null): void { }
    swing(_swing: Swing): void { }
    toggleMap(): void { }
    skip(): void { }
}
