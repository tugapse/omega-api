import { describe, it } from "node:test";
import { expect } from "./expect";
import { SOLID_TILES, Tile } from "../Files/Scripts/rules/Tiles";
import { readVillage, Thing, TILE_OF } from "./village";

const village = readVillage();
const things = (letter: string) => village.things.filter((t) => t.letter === letter);
const solid = (x: number, y: number) => x < 0 || y < 0 || x >= village.width || y >= village.height
    || SOLID_TILES.has(village.tiles[y * village.width + x]) || SOLID_TILES.has(village.blocks[y * village.width + x]);

/** The cells the hero can walk to from the start; `closed` cells block too (the gate, people, chests). */
function reachable(closed: Thing[]): Set<string> {
    const blocked = new Set(closed.map((t) => `${t.x},${t.y}`));
    const start = things("P")[0], seen = new Set([`${start.x},${start.y}`]), queue = [start];
    while (queue.length) {
        const { x, y } = queue.shift()!;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
            const key = `${nx},${ny}`;
            if (seen.has(key) || solid(nx, ny) || blocked.has(key)) continue;
            seen.add(key);
            queue.push({ letter: "", x: nx, y: ny });
        }
    }
    return seen;
}
const nextTo = (cells: Set<string>, t: Thing) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cells.has(`${t.x + dx},${t.y + dy}`));

describe("The village map", () => {
    it("uses the tile numbers of the tileset", () => {
        expect(TILE_OF["~"]).toBe(Tile.water);
        expect(TILE_OF["t"]).toBe(Tile.forestTree);
        expect(TILE_OF["H"]).toBe(Tile.bridge);
        expect(SOLID_TILES.has(Tile.bridge)).toBe(false);
    });

    it("has one hero, elder, villager, gate and chest, and enough mushrooms", () => {
        for (const letter of ["P", "E", "V", "G", "K"]) expect(things(letter)).toHaveLength(1);
        expect(things("M").length).toBeGreaterThanOrEqual(3);
        expect(things("S").length).toBeGreaterThan(0);
    });

    it("keeps the ground under the blocks walkable, and the blocks solid", () => {
        for (let i = 0; i < village.tiles.length; i++) {
            if (village.blocks[i] < 0) continue;
            expect(SOLID_TILES.has(village.tiles[i])).toBe(false);
            expect(SOLID_TILES.has(village.blocks[i])).toBe(true);
        }
    });

    it("has a campfire in the village square", () => {
        expect(things("F")).toHaveLength(1);
    });

    it("puts nothing on a solid tile", () => {
        for (const t of village.things) expect(solid(t.x, t.y)).toBe(false);
    });

    const people = [...things("E"), ...things("V"), ...things("K"), ...things("F")];

    it("lets the hero reach everyone, every mushroom, coin and slime with the gate shut", () => {
        const cells = reachable([...things("G"), ...people]);
        for (const t of [...things("M"), ...things("C"), ...things("S"), ...things("h")]) expect(cells.has(`${t.x},${t.y}`)).toBe(true);
        for (const t of [...things("E"), ...things("V"), ...things("G")]) expect(nextTo(cells, t)).toBe(true);
    });

    it("keeps the chest behind the gate until it opens", () => {
        const chest = things("K")[0];
        expect(nextTo(reachable([...things("G"), ...people]), chest)).toBe(false);
        expect(nextTo(reachable(people), chest)).toBe(true);
    });
});
