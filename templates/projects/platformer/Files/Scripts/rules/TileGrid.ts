/** What a square metre of the level is, for whatever moves through it. */
export type Tile = "empty" | "solid" | "spikes";

/**
 * The level as the things in it see it: one tile per metre, row 0 at the
 * bottom. The blocks of the scene write themselves into it when the level
 * starts, and again when they change.
 */
export class TileGrid {
    private _columns: Tile[][] = [];
    private _width = 0;

    /** The first column past the last tile. */
    get width(): number {
        return this._width;
    }

    clear(): void {
        this._columns = [];
        this._width = 0;
    }

    set(x: number, y: number, tile: Tile): void {
        if (x < 0 || y < 0) return;
        while (this._columns.length <= x) this._columns.push([]);
        this._columns[x][y] = tile;
        if (tile !== "empty") this._width = Math.max(this._width, x + 1);
    }

    /** Fills a rectangle of tiles from its lower left corner. */
    fill(x: number, y: number, width: number, height: number, tile: Tile): void {
        for (let column = x; column < x + width; column++) {
            for (let row = y; row < y + height; row++) this.set(column, row, tile);
        }
    }

    /** Outside the level there is nothing, except a wall on the left. */
    at(x: number, y: number): Tile {
        if (x < 0) return "solid";
        return this._columns[x]?.[y] ?? "empty";
    }

    solid(x: number, y: number): boolean {
        return this.at(x, y) === "solid";
    }
}
