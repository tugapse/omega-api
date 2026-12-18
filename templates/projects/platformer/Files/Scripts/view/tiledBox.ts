import { MeshData } from "omega-game-engine";
import { Vec3 } from "../core/Vec";

type Corner = (u: number, v: number) => Vec3;

/** A box between two corners, with its texture repeated every metre on every side. */
export function tiledBox([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3): MeshData {
    const vertices: Vec3[] = [], normals: Vec3[] = [], uvs: [number, number][] = [], indices: number[] = [];
    const side = (normal: Vec3, across: number, up: number, at: Corner) => {
        const first = vertices.length;
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
            vertices.push(at(u, v));
            normals.push(normal);
            uvs.push([u * across, (1 - v) * up]);
        }
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    };
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    side([0, 0, 1], w, h, (u, v) => [x0 + u * w, y0 + v * h, z1]);
    side([0, 0, -1], w, h, (u, v) => [x1 - u * w, y0 + v * h, z0]);
    side([1, 0, 0], d, h, (u, v) => [x1, y0 + v * h, z1 - u * d]);
    side([-1, 0, 0], d, h, (u, v) => [x0, y0 + v * h, z0 + u * d]);
    side([0, 1, 0], w, d, (u, v) => [x0 + u * w, y1, z1 - v * d]);
    side([0, -1, 0], w, d, (u, v) => [x0 + u * w, y0, z0 + v * d]);
    const mesh = new MeshData(vertices, normals, uvs, indices);
    mesh.providedNormals = true;
    return mesh;
}
