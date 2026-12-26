import { Resources, Texture } from "omega-game-engine";
import type { Playfield } from "../rules/ballFlight";
import { Surface } from "../rules/surfaces";
import type { MapView } from "./MapView";

type Rgb = readonly [number, number, number];

const COLORS: Record<Surface, Rgb | null> = {
    tee: [126, 205, 92], fairway: [84, 178, 70], rough: [34, 108, 52], green: [136, 214, 100], sand: [242, 224, 160], water: [52, 150, 230], out: null,
};
/** The mown stripes of the fairway, in metres, and how much darker every other one is. */
const STRIPE = 12, STRIPE_SHADE = 0.9;
/** How much the slopes catch the light. */
const RELIEF = 1.6;

/** Paints the course as seen from above. It is slow, so it is done once for each view. */
export function paintCourse({ ground, trees }: Playfield, view: MapView): Texture {
    const { width, height, scale } = view, pixels = new Uint8Array(width * height * 4), normal = [0, 1, 0];
    for (let y = 0, at = 0; y < height; y++) {
        for (let x = 0; x < width; x++, at += 4) {
            const spot = view.toCourse(x + 0.5, y + 0.5), surface = ground.surface(spot.x, spot.z), color = COLORS[surface];
            if (!color) continue;
            ground.normal(spot.x, spot.z, normal);
            const striped = surface === "fairway" && Math.floor((height - y) / scale / STRIPE) % 2 === 0;
            const light = Math.max(0.7, 1 - (normal[0] + normal[2]) * RELIEF) * (striped ? STRIPE_SHADE : 1);
            for (let k = 0; k < 3; k++) pixels[at + k] = Math.min(255, color[k] * light);
            pixels[at + 3] = 255;
        }
    }
    const disc = (x: number, y: number, radius: number, color: Rgb, alpha = 1) => paintDisc(pixels, width, height, x, y, radius, color, alpha);
    for (const tree of trees?.trees ?? []) {
        if (ground.surface(tree.x, tree.z) === "out") continue;
        const [x, y] = view.toMap(tree), radius = Math.max(1.5, tree.crownRadius * scale);
        disc(x + radius * 0.25, y + radius * 0.3, radius, [0, 30, 10], 0.35);
        disc(x, y, radius, [23, 80, 44]);
        disc(x - radius * 0.25, y - radius * 0.25, radius * 0.55, [42, 112, 64]);
    }
    return Texture.create(Resources.for().gl!, width, height, pixels);
}

/** A disc with a soft edge over what is painted. */
function paintDisc(pixels: Uint8Array, width: number, height: number, cx: number, cy: number, radius: number, color: Rgb, alpha: number): void {
    const from = (centre: number) => Math.max(0, Math.floor(centre - radius - 1)), to = (centre: number, end: number) => Math.min(end, Math.ceil(centre + radius + 1));
    for (let y = from(cy); y < to(cy, height); y++) {
        for (let x = from(cx); x < to(cx, width); x++) {
            const cover = Math.min(1, Math.max(0, radius - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + 0.5)) * alpha, at = (y * width + x) * 4;
            if (!cover) continue;
            for (let k = 0; k < 3; k++) pixels[at + k] += (color[k] - pixels[at + k]) * cover;
            pixels[at + 3] = Math.max(pixels[at + 3], cover * 255);
        }
    }
}
