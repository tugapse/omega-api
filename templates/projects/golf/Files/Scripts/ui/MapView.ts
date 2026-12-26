import { directionTo, Spot, spotAlong } from "../rules/surfaces";

/** From the course to a map of `width` × `height` pixels that has a direction of the course as its up. */
export class MapView {
    private constructor(
        readonly width: number, readonly height: number,
        private readonly centre: Spot, private readonly up: number, /** Pixels per metre. */ readonly scale: number,
    ) { }

    /** Shows all these spots and `margin` metres around them, going up from the first one to `goal`. */
    static around(spots: readonly Spot[], goal: Spot, margin: number, width: number, height: number): MapView {
        const [from] = spots, up = directionTo(from, goal);
        const across = spots.map((spot) => MapView.turned(spot, from, up)[0]), along = spots.map((spot) => MapView.turned(spot, from, up)[1]);
        const left = Math.min(...across), right = Math.max(...across), low = Math.min(...along), high = Math.max(...along);
        const scale = Math.min(width / (right - left + 2 * margin), height / (high - low + 2 * margin));
        const centre = spotAlong(spotAlong(from, up, (low + high) / 2), up + Math.PI / 2, (left + right) / 2);
        return new MapView(width, height, centre, up, scale);
    }

    /** Metres to the right and ahead of `from`. */
    private static turned(spot: Spot, from: Spot, up: number): [number, number] {
        const dx = spot.x - from.x, dz = spot.z - from.z, s = Math.sin(up), c = Math.cos(up);
        return [dx * c + dz * s, dx * s - dz * c];
    }

    toMap(spot: Spot): [number, number] {
        const [right, ahead] = MapView.turned(spot, this.centre, this.up);
        return [this.width / 2 + right * this.scale, this.height / 2 - ahead * this.scale];
    }

    toCourse(x: number, y: number): Spot {
        const right = (x - this.width / 2) / this.scale, ahead = (this.height / 2 - y) / this.scale, s = Math.sin(this.up), c = Math.cos(this.up);
        return { x: this.centre.x + right * c + ahead * s, z: this.centre.z + right * s - ahead * c };
    }

    /** A direction of the course as an angle on the map, clockwise from its up. */
    angle(direction: number): number {
        return direction - this.up;
    }
}
