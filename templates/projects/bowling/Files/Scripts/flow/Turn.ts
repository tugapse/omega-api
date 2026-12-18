import type { Pin } from "../gameplay/Pin";
import { ThrowParams } from "../rules/throwing";

/** What the stages of one turn tell each other. */
export class Turn {
    throw: ThrowParams = { speed: 0, angle: 0, spin: 0 };
    /** The pins standing when the ball was thrown. */
    standing: Pin[] = [];
    gutter = false;
    /** The roll is worth a replay. */
    highlight = false;
    /** The roll ended this player's frame. */
    passed = false;
    /** The roll took the player up a level. */
    levelUp = false;
}
