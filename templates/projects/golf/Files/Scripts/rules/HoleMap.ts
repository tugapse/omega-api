import type { Playfield } from "./ballFlight";
import type { Spot } from "./surfaces";

/** A hole as players think of it: what the ball plays on, and the way to the flag. */
export interface HoleMap {
    field: Playfield;
    /** The points a good shot goes for, from the tee to the green. */
    fairway: Spot[];
}
