export type Vec3 = [number, number, number];
type ReadVec = ArrayLike<number>;

/** Small vector maths on plain `[x, y, z]` values, which the engine accepts everywhere. */
export class Vec {
    static of(v: ReadVec): Vec3 {
        return [v[0], v[1], v[2]];
    }

    static add(a: ReadVec, b: ReadVec, scale = 1): Vec3 {
        return [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
    }

    static sub(a: ReadVec, b: ReadVec): Vec3 {
        return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    }

    static scale(a: ReadVec, k: number): Vec3 {
        return [a[0] * k, a[1] * k, a[2] * k];
    }

    static dot(a: ReadVec, b: ReadVec): number {
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    static cross(a: ReadVec, b: ReadVec): Vec3 {
        return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    }

    static length(a: ReadVec): number {
        return Math.hypot(a[0], a[1], a[2]);
    }

    static distance(a: ReadVec, b: ReadVec): number {
        return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    }

    static normalize(a: ReadVec): Vec3 {
        return Vec.scale(a, 1 / (Vec.length(a) || 1));
    }

    static lerp(a: ReadVec, b: ReadVec, t: number): Vec3 {
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }

    /** `v` turned by the quaternion `q`. */
    static rotate(v: ReadVec, q: ReadVec): Vec3 {
        const u: Vec3 = [q[0], q[1], q[2]];
        const t = Vec.scale(Vec.cross(u, v), 2);
        return Vec.add(Vec.add(v, t, q[3]), Vec.cross(u, t));
    }
}

export type Quat = [number, number, number, number];

export class Quats {
    static readonly identity: Quat = [0, 0, 0, 1];

    static of(q: ReadVec): Quat {
        return [q[0], q[1], q[2], q[3]];
    }

    /** A turn of `radians` about a unit axis. */
    static around(axis: ReadVec, radians: number): Quat {
        const s = Math.sin(radians / 2);
        return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(radians / 2)];
    }

    static multiply(a: ReadVec, b: ReadVec): Quat {
        return [
            a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
            a[3] * b[1] + a[1] * b[3] + a[2] * b[0] - a[0] * b[2],
            a[3] * b[2] + a[2] * b[3] + a[0] * b[1] - a[1] * b[0],
            a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
        ];
    }

    /** Between two rotations, the short way round. */
    static blend(a: ReadVec, b: ReadVec, t: number): Quat {
        const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
        const q = [0, 1, 2, 3].map((i) => a[i] + (b[i] * sign - a[i]) * t);
        const length = Math.hypot(...q) || 1;
        return [q[0] / length, q[1] / length, q[2] / length, q[3] / length];
    }
}
