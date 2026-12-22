/** Keeping a view inside a map. Pure. */
export class CameraBounds {
    /**
     * Where a view (its half sizes) centred near (x, y) can be without showing
     * past the edges of the map (its bottom-left corner and size). A map
     * smaller than the view is centred.
     */
    static clamp(x: number, y: number, halfWidth: number, halfHeight: number, origin: [number, number], size: [number, number]): [number, number] {
        const axis = (v: number, half: number, start: number, length: number) =>
            length <= half * 2 ? start + length / 2 : Math.min(start + length - half, Math.max(start + half, v));
        return [axis(x, halfWidth, origin[0], size[0]), axis(y, halfHeight, origin[1], size[1])];
    }
}
