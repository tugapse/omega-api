import { Affine, Color, Resources, Texture, UiNode, UiPainter } from "omega-game-engine";

export type Point = readonly [number, number];
/** Red, green, blue and alpha, from 0 to 1. */
export type Ink = readonly [number, number, number, number];

/** A colour of the inspector, as the pen takes it. */
export function inkOf({ r, g, b, a }: Color): Ink {
    return [r, g, b, a];
}

/** Pixels across the picture of a shape. */
const SIZE = 64;

/** Draws lines, dots and small shapes in an element, in its own units, with the boxes and images the engine draws. */
export class Pen {
    private _painter!: UiPainter;
    private _node!: UiNode;

    /** What is drawn next is in this element. */
    use(painter: UiPainter, node: UiNode): this {
        this._painter = painter;
        this._node = node;
        return this;
    }

    line([x0, y0]: Point, [x1, y1]: Point, width: number, color: Ink, round = false): void {
        const length = Math.hypot(x1 - x0, y1 - y0) + (round ? width : 0);
        this._painter.box({
            x: (x0 + x1 - length) / 2, y: (y0 + y1 - width) / 2, width: length, height: width, color, radius: round ? width / 2 : 0,
        }, (-Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI);
    }

    /** Lines from each point to the next. Where one is null the line breaks. */
    path(points: readonly (Point | null)[], width: number, color: Ink): void {
        for (let i = 1; i < points.length; i++) {
            const from = points[i - 1], to = points[i];
            if (from && to) this.line(from, to, width, color);
        }
    }

    dot([x, y]: Point, radius: number, color: Ink, border = 0): void {
        const r = radius + border;
        this._painter.box({ x: x - r, y: y - r, width: 2 * r, height: 2 * r, radius: r, color, border, borderColor: [0, 0, 0, 0.55] });
    }

    diamond([x, y]: Point, radius: number, color: Ink): void {
        const side = radius * Math.SQRT2;
        this._painter.box({ x: x - side / 2, y: y - side / 2, width: side, height: side, radius: 1, color, border: 1.2, borderColor: [0.25, 0.15, 0, 0.8] }, 45);
    }

    /** A shape's picture centred on a point, turned clockwise by an angle in radians. */
    shape(texture: Texture, [x, y]: Point, size: number, turn = 0): void {
        const node = this._node, painter = this._painter, turned = Affine.about(x, y, (-turn * 180) / Math.PI, 1, 1, size / 2, size / 2);
        painter.use({ ...node, matrix: Affine.multiply(node.matrix, turned) });
        painter.image(texture.glTexture!, { x: 0, y: 0, width: size, height: size, color: [1, 1, 1, 1] });
        painter.use(node);
    }

    /** The picture of a polygon with a dark edge. Its corners go from -1 to 1. */
    static polygon(corners: readonly Point[], [red, green, blue]: Ink): Texture {
        const edge = 0.13, softness = 2.5 / SIZE;
        // From 0 to 1 where the depth goes past a limit, with no jagged steps.
        const past = (depth: number, limit: number) => Math.min(1, Math.max(0, (depth - limit) / softness + 0.5));
        const toShape = (pixel: number) => ((pixel + 0.5) / SIZE) * 2 - 1;

        const pixels = new Uint8Array(SIZE * SIZE * 4);
        for (let y = 0; y < SIZE; y++) {
            for (let x = 0; x < SIZE; x++) {
                const depth = Pen.depth(corners, [toShape(x), toShape(y)]);
                const light = past(depth, edge), alpha = past(depth, 0);
                pixels.set([red * light * 255, green * light * 255, blue * light * 255, alpha * 255], (y * SIZE + x) * 4);
            }
        }
        return Texture.create(Resources.for().gl!, SIZE, SIZE, pixels);
    }

    /** How far inside a polygon a point is: the distance to its nearest side, negative outside. */
    private static depth(corners: readonly Point[], point: Point): number {
        let isInside = false, nearest = Infinity;
        corners.forEach((to, i) => {
            const from = corners[(i + corners.length - 1) % corners.length];
            nearest = Math.min(nearest, Pen.distanceToSide(from, to, point));
            // A line to the left from a point inside crosses the sides an odd number of times.
            if (Pen.isCrossed(from, to, point)) isInside = !isInside;
        });
        return isInside ? nearest : -nearest;
    }

    private static distanceToSide([x0, y0]: Point, [x1, y1]: Point, [x, y]: Point): number {
        const dx = x1 - x0, dy = y1 - y0;
        const along = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(x - x0 - dx * along, y - y0 - dy * along);
    }

    private static isCrossed([x0, y0]: Point, [x1, y1]: Point, [x, y]: Point): boolean {
        const isAtHeight = y0 > y !== y1 > y;
        return isAtHeight && x < x0 + ((y - y0) / (y1 - y0)) * (x1 - x0);
    }
}
