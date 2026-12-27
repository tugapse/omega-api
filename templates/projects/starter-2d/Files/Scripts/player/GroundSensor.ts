import { PhysicsWorld, RaycastHit, SceneEntity } from "omega-game-engine";

/** A surface that points up at least this much is floor (slopes up to 60°). A steeper one is a wall. */
const FLOOR_NORMAL = 0.5;
/** Floor this far below the feet still counts, so running down a hill does not leave the ground. */
const REACH = 0.15;

/** The floor under a body. */
export interface Floor {
    entity: SceneEntity;
    /** How much it climbs for each metre to the right: 0 is flat. */
    slope: number;
    /** The space left between the body and the floor. */
    gap: number;
}

/** Feels for the floor and the walls around a capsule, with rays that pass through the capsule itself. */
export class GroundSensor {
    /**
     * @param feet From the entity's position down to the bottom of its collider.
     * @param halfWidth From the entity's position to the side of its collider.
     */
    constructor(private readonly _entity: SceneEntity, private readonly _feet: number, private readonly _halfWidth: number) { }

    /** The nearest floor under the middle or either side of the body, or null in the air. */
    floor(): Floor | null {
        let nearest: Floor | null = null;
        for (const side of [-0.6 * this._halfWidth, 0, 0.6 * this._halfWidth]) {
            const hit = this.ray(side, 0, 0, -1, this._feet + this._halfWidth + REACH);
            if (!hit || hit.normal[1] < FLOOR_NORMAL) continue;
            const slope = -hit.normal[0] / hit.normal[1], gap = hit.distance - this.touching(side, slope);
            if (gap <= REACH && (!nearest || gap < nearest.gap)) nearest = { entity: hit.entity, slope, gap: Math.max(0, gap) };
        }
        return nearest;
    }

    /** What the head touches, or null. */
    above(): SceneEntity | null {
        for (const side of [0, -0.7 * this._halfWidth, 0.7 * this._halfWidth]) {
            const hit = this.ray(side, 0, 0, 1, this._feet + 0.12);
            if (hit) return hit.entity;
        }
        return null;
    }

    /** Whether there is a wall right beside the body: `side` is -1 for the left and 1 for the right. */
    wallAt(side: number): boolean {
        return [-0.5, 0, 0.5].some((height) => {
            const hit = this.ray(0, height * this._feet, side, 0, this._halfWidth + 0.06);
            return !!hit && hit.normal[1] < FLOOR_NORMAL;
        });
    }

    /** How long a ray down from `side` is when the capsule's round end rests on a floor with this slope. */
    private touching(side: number, slope: number): number {
        const straight = this._feet - this._halfWidth;
        return straight + this._halfWidth * Math.hypot(1, slope) - slope * side;
    }

    /** A ray that starts at the entity's position moved by (dx, dy). */
    private ray(dx: number, dy: number, toX: number, toY: number, length: number): RaycastHit | null {
        const [x, y, z] = this._entity.transform.worldPosition;
        return PhysicsWorld.main?.raycast([x + dx, y + dy, z], [toX, toY, 0], length, true, this._entity) ?? null;
    }
}
