import { GroundGrid } from "../Files/Scripts/rules/GroundGrid";
import { Surface } from "../Files/Scripts/rules/surfaces";

type SurfaceAt = Surface | ((x: number, z: number) => Surface);

/** 300 × 420 m of ground running towards -z, tilted by so many metres per metre along x and z. */
export function ground(surface: SurfaceAt = "fairway", tiltX = 0, tiltZ = 0): GroundGrid {
    const area = { x: -150, z: -400, width: 300, length: 420, heightStep: 2, surfaceStep: 1 };
    return new GroundGrid(area, (x, z) => tiltX * x + tiltZ * z, typeof surface === "function" ? surface : () => surface);
}

/** A seeded random number generator, so a test always sees the same game. */
export function seeded(seed: number): () => number {
    let state = (seed * 2654435761) >>> 0 || 1;
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 2 ** 32;
    };
}
