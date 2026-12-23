/** Where something is on a track. */
export class TrackPlace {
    constructor(
        /** The nearest sample of the track's line. */
        readonly index: number,
        /** Distance along the line from the start (m). */
        readonly along: number,
        /** Distance across it (m, positive to the left). */
        readonly side: number,
        /** The speed (m/s) a car hit a wall with to get here, 0 if none. */
        readonly wallHit = 0,
    ) { }

    /** The start of the track. */
    static start(): TrackPlace {
        return new TrackPlace(0, 0, 0);
    }

    withWallHit(speed: number): TrackPlace {
        return new TrackPlace(this.index, this.along, this.side, speed);
    }

    /** How far `other` is ahead of this place (m, negative behind), the short way round a track of `length`. */
    gapTo(other: TrackPlace, length: number): number {
        let gap = other.along - this.along;
        if (gap < -length / 2) gap += length;
        if (gap > length / 2) gap -= length;
        return gap;
    }
}
