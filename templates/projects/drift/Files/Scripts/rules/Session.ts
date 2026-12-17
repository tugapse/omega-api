import type { Championship } from "./Championship";

export type ModeId = "cup" | "race" | "trial";

/** What is being played, on its way from scene to scene. */
export class Session {
    private static arriving: Session | null = null;

    constructor(
        readonly mode: ModeId, readonly scene: string, readonly reversed: boolean,
        /** The player's car, by its name in the garage. */
        readonly car: string, readonly championship: Championship | null = null,
    ) { }

    /** The next race of the cup. */
    next(): Session {
        const { scene, reversed } = this.championship!.race;
        return new Session(this.mode, scene, reversed, this.car, this.championship);
    }

    /** Leaves it for the next scene to pick up. */
    travel(): void {
        Session.arriving = this;
    }

    /** What was on its way to a scene. Only one scene gets it. */
    static arrive(scene: string): Session | null {
        const session = Session.arriving;
        Session.arriving = null;
        return session?.scene === scene ? session : null;
    }
}
