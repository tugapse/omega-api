import { ClassMetadata, ClassType, SceneEntity, TilemapBehaviour } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { SOLID_TILES } from "../rules/Tiles";
import { Box, WalkGrid } from "../rules/WalkGrid";

/**
 * Where things can walk: the solid tiles of the tilemaps under this entity
 * (water, trees, walls…) and the cells that characters and things block
 * while they stand there (a closed gate, a chest, a villager). Cell (0, 0) is
 * the bottom-left one of the tilemaps, which sit at this entity's position.
 */
export class World extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "World", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "Walls, water and blockers: how characters move through the map.",
    };

    private _maps: TilemapBehaviour[] = [];
    private readonly _blocked = new Map<string, number>();
    private readonly _grid = new WalkGrid((x, y) => this.solidCell(x, y));

    constructor() {
        super("World");
    }

    protected override onStart(): void {
        this._maps = this.family().slice(1).flatMap((entity: SceneEntity) => entity.getBehaviours(TilemapBehaviour));
    }

    /** The map's size in cells. */
    get width(): number { return Math.max(0, ...this._maps.map((m) => m.grid.width)); }
    get height(): number { return Math.max(0, ...this._maps.map((m) => m.grid.height)); }

    /** Where the map starts in the world (its bottom-left corner). */
    get origin(): [number, number] {
        const p = this.parent.transform.worldPosition;
        return [p[0], p[1]];
    }

    /** Whether a cell is a wall, water, outside the map, or blocked by something standing on it. */
    solidCell(x: number, y: number): boolean {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) return true;
        if (this._blocked.has(`${x},${y}`)) return true;
        return this._maps.some((m) => SOLID_TILES.has(m.grid.get(x, y)));
    }

    /** Where a box (in world units) ends after trying to move by (dx, dy). */
    move(box: Box, dx: number, dy: number): { x: number; y: number } {
        const [ox, oy] = this.origin;
        const moved = this._grid.move({ ...box, x: box.x - ox, y: box.y - oy }, dx, dy);
        return { x: moved.x + ox, y: moved.y + oy };
    }

    /** The cell under a world point. */
    cellAt(x: number, y: number): [number, number] {
        const [ox, oy] = this.origin;
        return [Math.floor(x - ox), Math.floor(y - oy)];
    }

    /** Something stands on the cell under (x, y) and blocks it, or no longer does. */
    block(x: number, y: number, blocked: boolean): void {
        const key = this.cellAt(x, y).join(",");
        const count = (this._blocked.get(key) ?? 0) + (blocked ? 1 : -1);
        if (count > 0) this._blocked.set(key, count);
        else this._blocked.delete(key);
    }
}
