import { distance, Spot } from "./surfaces";

/** The rings around a target at the range, from the inside out: their radius in metres and their points. */
export const RINGS = [{ radius: 3, points: 50 }, { radius: 8, points: 25 }, { radius: 15, points: 10 }] as const;

/** The points of a ball that came to rest at a spot. */
export function ringPoints(targets: readonly Spot[], ball: Spot): number {
    const nearest = Math.min(...targets.map((target) => distance(target, ball)));
    return RINGS.find((ring) => nearest <= ring.radius)?.points ?? 0;
}
