import { directionTo, Spot, spotAlong } from "../rules/surfaces";

/** From the course to a map of `width` × `height` pixels that has a direction of the course as its up. */
export class MapView {
    private constructor(
        readonly width: number, readonly height: number,
        private readonly _centre: Spot, private readonly up: number, /** Pixels per metre. */ readonly scale: number,
    ) { }

    /** Shows all these spots and `margin` metres around them, going up from the first one to `goal`. */
    static around(spots: readonly Spot[], goal: Spot, margin: number, width: number, height: number): MapView {
        const from = spots[0], up = directionTo(from, goal);
        const places = spots.map((spot) => MapView.turned(spot, from, up));
        const rights = places.map(([right]) => right), aheads = places.map(([, ahead]) => ahead);
        const left = Math.min(...rights), right = Math.max(...rights);
        const nearest = Math.min(...aheads), farthest = Math.max(...aheads);

        const scale = Math.min(width / (right - left + 2 * margin), height / (farthest - nearest + 2 * margin));
        const halfway = spotAlong(from, up, (nearest + farthest) / 2);
        const centre = spotAlong(halfway, up + Math.PI / 2, (left + right) / 2);
        return new MapView(width, height, centre, up, scale);
    }

    /** Where a spot is seen from `from`, looking `up`: metres to the right, and metres ahead. */
    private static turned(spot: Spot, from: Spot, up: number): [number, number] {
        const dx = spot.x - from.x, dz = spot.z - from.z, sin = Math.sin(up), cos = Math.cos(up);
        return [dx * cos + dz * sin, dx * sin - dz * cos];
    }

    toMap(spot: Spot): [number, number] {
        const [right, ahead] = MapView.turned(spot, this._centre, this.up);
        return [this.width / 2 + right * this.scale, this.height / 2 - ahead * this.scale];
    }

    toCourse(x: number, y: number): Spot {
        const right = (x - this.width / 2) / this.scale, ahead = (this.height / 2 - y) / this.scale;
        const sin = Math.sin(this.up), cos = Math.cos(this.up);
        return { x: this._centre.x + right * cos + ahead * sin, z: this._centre.z + right * sin - ahead * cos };
    }

    /** A direction of the course as an angle on the map, clockwise from its up. */
    angle(direction: number): number {
        return direction - this.up;
    }
}
