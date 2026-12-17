import { TerrainBehaviour, TerrainVegetationBehaviour } from "omega-game-engine";
import { GroundGrid } from "../rules/GroundGrid";
import { Surface } from "../rules/surfaces";
import { Tree } from "../rules/trees";

/** How the painted layers of the terrain play, by their names. */
const LAYERS: Record<string, Surface> = {
    rough: "rough", "first cut": "rough", fairway: "fairway", green: "green", sand: "sand",
};

/** Asks the terrain, once, for what the ball needs to know: sculpt or paint it in the editor and the ball plays it. */
export class TerrainReader {
    private readonly surfaces: Surface[];
    private readonly weights = new Float32Array(8);

    /** The terrain may be moved, but not turned or scaled. */
    constructor(private readonly terrain: TerrainBehaviour) {
        this.surfaces = terrain.material.layers.map((layer) => LAYERS[layer.name.toLowerCase()] ?? "rough");
    }

    /** The ground, with what lies on it: `over` says when a spot is something else than its layer. */
    ground(over: (x: number, y: number, z: number) => Surface | null): GroundGrid {
        const { size, resolution, splatResolution } = this.terrain.settings;
        const cells = this.terrain.grid.all();
        const [ox, , oz] = this.terrain.transform.worldPosition;
        const left = Math.min(...cells.map((c) => c.cx)), far = Math.min(...cells.map((c) => c.cz));
        const right = Math.max(...cells.map((c) => c.cx)) + 1, near = Math.max(...cells.map((c) => c.cz)) + 1;
        const area = {
            x: ox + left * size, z: oz + far * size, width: (right - left) * size, length: (near - far) * size,
            heightStep: size / resolution, surfaceStep: size / splatResolution,
        };
        const height = (x: number, z: number) => this.terrain.heightAt(x, z) ?? 0;
        return new GroundGrid(area, height, (x, z) => over(x, height(x, z), z) ?? this.paintedSurface(x - ox, z - oz));
    }

    private paintedSurface(x: number, z: number): Surface {
        const weights = this.terrain.layerWeightsAt(x, z, this.weights);
        let strongest = 0;
        for (let i = 1; i < this.surfaces.length; i++) if (weights[i] > weights[strongest]) strongest = i;
        return this.surfaces[strongest];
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
