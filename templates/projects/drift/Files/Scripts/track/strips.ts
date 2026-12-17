import { MeshData } from "omega-game-engine";
import { Sample, Track } from "../rules/trackLine";

type Edge = [offset: number, height: number];

/** A mesh made of strips that follow the road. */
export class StripMesh {
    private readonly positions: [number, number, number][] = [];
    private readonly normals: [number, number, number][] = [];
    private readonly uvs: [number, number][] = [];
    private readonly indices: number[] = [];

    constructor(private readonly track: Track) { }

    /**
     * A strip all the way round, between two edges given by how far they are
     * from the middle of the road (positive left) and how high. The texture
     * runs along it, once every `repeat` metres.
     */
    add(a: Edge, b: Edge, normal: (at: Sample) => [number, number, number], repeat: number, across = false): this {
        const { samples, length } = this.track, start = this.positions.length;
        // The texture must meet itself at the line.
        const scale = Math.max(1, Math.round(length / repeat)) / samples.length;
        for (let i = 0; i <= samples.length; i++) {
            const at = samples[i % samples.length];
            for (const [side, [offset, height]] of [a, b].entries()) {
                this.positions.push([at.x + at.nx * offset, height, -(at.y + at.ny * offset)]);
                this.normals.push(normal(at));
                this.uvs.push(across ? [i * scale, 1 - side] : [side, i * scale]);
            }
            const k = start + i * 2;
            if (i) this.indices.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
        }
        return this;
    }

    build(): MeshData {
        const mesh = new MeshData(this.positions, this.normals, this.uvs, this.indices);
        mesh.providedNormals = true;
        return mesh;
    }
}
