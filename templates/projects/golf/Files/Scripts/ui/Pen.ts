import { Affine, Resources, Texture, UiNode, UiPainter } from "omega-game-engine";

export type Point = readonly [number, number];
/** Red, green, blue and alpha, from 0 to 1. */
export type Ink = readonly [number, number, number, number];

/** Pixels across the picture of a shape. */
const SIZE = 64;

/** Draws lines, dots and small shapes in an element, in its own units, with the boxes and images the engine draws. */
export class Pen {
    private painter!: UiPainter;
    private node!: UiNode;

    /** What is drawn next is in this element. */
    use(painter: UiPainter, node: UiNode): this {
        this.painter = painter;
        this.node = node;
        return this;
    }

    line([x0, y0]: Point, [x1, y1]: Point, width: number, color: Ink, round = false): void {
        const length = Math.hypot(x1 - x0, y1 - y0) + (round ? width : 0);
        this.painter.box({
            x: (x0 + x1 - length) / 2, y: (y0 + y1 - width) / 2, width: length, height: width, color, radius: round ? width / 2 : 0,
        }, (-Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI);
    }

    dot([x, y]: Point, radius: number, color: Ink, border = 0): void {
        const r = radius + border;
        this.painter.box({ x: x - r, y: y - r, width: 2 * r, height: 2 * r, radius: r, color, border, borderColor: [0, 0, 0, 0.55] });
    }

    diamond([x, y]: Point, radius: number, color: Ink): void {
        const side = radius * Math.SQRT2;
        this.painter.box({ x: x - side / 2, y: y - side / 2, width: side, height: side, radius: 1, color, border: 1.2, borderColor: [0.25, 0.15, 0, 0.8] }, 45);
    }

    /** A shape's picture centred on a point, turned clockwise by an angle in radians. */
    shape(texture: Texture, [x, y]: Point, size: number, turn = 0): void {
        const { node, painter } = this, turned = Affine.about(x, y, (-turn * 180) / Math.PI, 1, 1, size / 2, size / 2);
        painter.use({ ...node, matrix: Affine.multiply(node.matrix, turned) });
        painter.image(texture.glTexture!, { x: 0, y: 0, width: size, height: size, color: [1, 1, 1, 1] });
        painter.use(node);
    }

    /** The picture of a polygon with a dark edge. Its corners go from -1 to 1. */
    static polygon(corners: readonly Point[], [r, g, b]: Ink): Texture {
        const pixels = new Uint8Array(SIZE * SIZE * 4), edge = 0.13, soft = 2.5 / SIZE;
        for (let i = 0; i < SIZE * SIZE; i++) {
            const at: Point = [((i % SIZE) + 0.5) / SIZE * 2 - 1, (Math.floor(i / SIZE) + 0.5) / SIZE * 2 - 1];
            const inside = Pen.depth(corners, at), light = Math.min(1, Math.max(0, (inside - edge) / soft + 0.5));
            pixels.set([r * light * 255, g * light * 255, b * light * 255, Math.min(1, Math.max(0, inside / soft + 0.5)) * 255], i * 4);
        }
        return Texture.create(Resources.for().gl!, SIZE, SIZE, pixels);
    }

    /** How far inside a polygon a point is; negative outside. */
    private static depth(corners: readonly Point[], [x, y]: Point): number {
        let inside = false, nearest = Infinity;
        corners.forEach(([x1, y1], i) => {
            const [x0, y0] = corners[(i || corners.length) - 1], dx = x1 - x0, dy = y1 - y0;
            const t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
            nearest = Math.min(nearest, Math.hypot(x - x0 - dx * t, y - y0 - dy * t));
            if (y0 > y !== y1 > y && x < x0 + ((y - y0) / dy) * dx) inside = !inside;
        });
        return inside ? nearest : -nearest;
    }
}
