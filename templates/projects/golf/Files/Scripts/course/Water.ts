import { ClassMetadata, ClassType, ScriptBehaviour, tooltip } from "omega-game-engine";

/** Still water: a ball is lost where this surface lies over the ground. Scale the entity to make it larger. */
export class Water extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Water", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "A lake or a stretch of stream. A ball that goes in costs a stroke.",
    };

    @tooltip("An ellipse. Otherwise a rectangle.")
    round = true;

    /** How high its surface is. */
    get level(): number {
        return this.transform.worldPosition[1];
    }

    /** Whether there is water over ground of this height. */
    covers(x: number, ground: number, z: number): boolean {
        const m = this.transform.modelMatrix;
        if (ground >= m[13]) return false;
        // Where the point is on the surface, whose model goes from -1 to 1.
        const dx = x - m[12], dz = z - m[14];
        const u = (dx * m[0] + dz * m[2]) / (m[0] * m[0] + m[2] * m[2]);
        const v = (dx * m[8] + dz * m[10]) / (m[8] * m[8] + m[10] * m[10]);
        return this.round ? u * u + v * v < 1 : Math.abs(u) < 1 && Math.abs(v) < 1;
    }
}
