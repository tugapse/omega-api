/** The tiles of Textures/tiles.png (one row of 16), by name. */
export const Tile = {
    grass: 0, flowers: 1, path: 2, water: 3, tree: 4, wall: 5, roof: 6, fence: 7,
    bridge: 8, forestFloor: 9, rock: 10, bush: 11, door: 12, tallGrass: 13, well: 14, forestTree: 15,
} as const;

/** The tiles nothing walks through. */
export const SOLID_TILES: ReadonlySet<number> = new Set([
    Tile.water, Tile.tree, Tile.wall, Tile.roof, Tile.fence, Tile.rock, Tile.bush, Tile.door, Tile.well, Tile.forestTree,
]);
