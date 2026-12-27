import { TerrainBehaviour, TerrainVegetationBehaviour } from "omega-game-engine";
import { GridArea, GroundGrid } from "../rules/GroundGrid";
import { Surface } from "../rules/surfaces";
import { Tree } from "../rules/trees";

/** How the painted layers of the terrain play, by their names. */
const LAYERS: Record<string, Surface> = {
    rough: "rough", "first cut": "rough", fairway: "fairway", green: "green", sand: "sand",
};

/** Asks the terrain, once, for what the ball needs to know: sculpt or paint it in the editor and the ball plays it. */
export class TerrainReader {
    private readonly _surfaces: Surface[];
    private readonly _weights = new Float32Array(8);

    /** The terrain may be moved, but not turned or scaled. */
    constructor(private readonly terrain: TerrainBehaviour) {
        this._surfaces = terrain.material.layers.map((layer) => LAYERS[layer.name.toLowerCase()] ?? "rough");
    }

    /** The ground, with what lies on it: `over` says when a spot is something else than its layer. */
    ground(over: (x: number, y: number, z: number) => Surface | null): GroundGrid {
        const [terrainX, , terrainZ] = this.terrain.transform.worldPosition;
        const height = (x: number, z: number) => this.terrain.heightAt(x, z) ?? 0;
        const surface = (x: number, z: number) => over(x, height(x, z), z) ?? this.paintedSurface(x - terrainX, z - terrainZ);
        return new GroundGrid(this.area(), height, surface);
    }

    /** The rectangle that has all the cells of the terrain. */
    private area(): GridArea {
        const { size, resolution, splatResolution } = this.terrain.settings;
        const [terrainX, , terrainZ] = this.terrain.transform.worldPosition;
        const cells = this.terrain.grid.all();
        const columns = cells.map((cell) => cell.cx), rows = cells.map((cell) => cell.cz);
        const firstColumn = Math.min(...columns), firstRow = Math.min(...rows);
        return {
            x: terrainX + firstColumn * size,
            z: terrainZ + firstRow * size,
            width: (Math.max(...columns) + 1 - firstColumn) * size,
            length: (Math.max(...rows) + 1 - firstRow) * size,
            heightStep: size / resolution,
            surfaceStep: size / splatResolution,
        };
    }

    private paintedSurface(x: number, z: number): Surface {
        const weights = this.terrain.layerWeightsAt(x, z, this._weights);
        let strongest = 0;
        for (let i = 1; i < this._surfaces.length; i++) if (weights[i] > weights[strongest]) strongest = i;
        return this._surfaces[strongest];
    }

    /** The trees that grow on the terrain, as obstacles. */
    trees(plants: TerrainVegetationBehaviour): Tree[] {
        // They grow a few at a time; the ball needs them all.
        plants.refresh(Infinity);
        const [ox, oy, oz] = this.terrain.transform.worldPosition;
        return this.terrain.grid.all().flatMap(({ cx, cz }) => plants.itemsOf(cx, cz).map((item): Tree => {
            const { height, radius, trunk } = plants.species[item.species];
            const tall = height * item.scale, y = oy + item.y;
            return {
                x: ox + item.x, y, z: oz + item.z, trunkRadius: trunk * item.scale, trunkHeight: tall * 0.45,
                crownY: y + tall * 0.6, crownRadius: radius * item.scale, crownHeight: tall * 0.38,
            };
        }));
    }
}
