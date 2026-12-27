import { Ground, Surface } from "./surfaces";

const SURFACES: Surface[] = ["tee", "fairway", "rough", "sand", "green", "water", "out"];

export interface GridArea {
    /** The corner with the lowest x and z. */
    x: number;
    z: number;
    /** Metres. */
    width: number;
    length: number;
    /** Metres between heights, and between surfaces. */
    heightStep: number;
    surfaceStep: number;
}

/**
 * A copy of the ground made for speed: heights and surfaces on two grids. The
 * ball takes 120 steps a second and the computer tries hundreds of shots, so
 * they ask this copy and not the terrain. Outside the area it is all "out".
 */
export class GroundGrid implements Ground {
    private readonly columns: number;
    private readonly rows: number;
    private readonly heights: Float32Array;
    private readonly across: number;
    private readonly along: number;
    private readonly surfaces: Uint8Array;

    constructor(private readonly area: GridArea, height: (x: number, z: number) => number, surface: (x: number, z: number) => Surface) {
        const { x, z, width, length, heightStep, surfaceStep } = area;
        this.columns = Math.round(width / heightStep) + 1;
        this.rows = Math.round(length / heightStep) + 1;
        this.heights = new Float32Array(this.columns * this.rows);
        for (let j = 0; j < this.rows; j++) {
            for (let i = 0; i < this.columns; i++) this.heights[j * this.columns + i] = height(x + i * heightStep, z + j * heightStep);
        }
        this.across = Math.round(width / surfaceStep);
        this.along = Math.round(length / surfaceStep);
        this.surfaces = new Uint8Array(this.across * this.along);
        for (let j = 0; j < this.along; j++) {
            for (let i = 0; i < this.across; i++) {
                this.surfaces[j * this.across + i] = SURFACES.indexOf(surface(x + (i + 0.5) * surfaceStep, z + (j + 0.5) * surfaceStep));
            }
        }
    }

    height(x: number, z: number): number {
        // The place on the grid. Its whole part is a corner; the rest is how far it is to the next one.
        const column = Math.max(0, Math.min(this.columns - 1.000001, (x - this.area.x) / this.area.heightStep));
        const row = Math.max(0, Math.min(this.rows - 1.000001, (z - this.area.z) / this.area.heightStep));
        const right = column - Math.floor(column), down = row - Math.floor(row);
        const corner = Math.floor(row) * this.columns + Math.floor(column), below = corner + this.columns;

        // Between the four corners around it.
        const { heights } = this;
        const upper = heights[corner] * (1 - right) + heights[corner + 1] * right;
        const lower = heights[below] * (1 - right) + heights[below + 1] * right;
        return upper * (1 - down) + lower * down;
    }

    normal(x: number, z: number, out: number[]): number[] {
        // How much it rises over a short way in x, and in z.
        const step = this.area.heightStep / 4;
        const dx = (this.height(x + step, z) - this.height(x - step, z)) / (2 * step);
        const dz = (this.height(x, z + step) - this.height(x, z - step)) / (2 * step);
        const length = Math.hypot(dx, 1, dz);
        out[0] = -dx / length;
        out[1] = 1 / length;
        out[2] = -dz / length;
        return out;
    }

    surface(x: number, z: number): Surface {
        const i = Math.floor((x - this.area.x) / this.area.surfaceStep), j = Math.floor((z - this.area.z) / this.area.surfaceStep);
        if (i < 0 || j < 0 || i >= this.across || j >= this.along) return "out";
        return SURFACES[this.surfaces[j * this.across + i]];
    }
}
