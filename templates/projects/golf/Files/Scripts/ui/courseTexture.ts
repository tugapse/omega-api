import { Resources, Texture } from "omega-game-engine";
import type { Playfield } from "../rules/ballFlight";
import { Ground, Surface } from "../rules/surfaces";
import type { Tree } from "../rules/trees";
import type { MapView } from "./MapView";

type Rgb = readonly [number, number, number];

const COLORS: Record<Surface, Rgb | null> = {
    tee: [126, 205, 92], fairway: [84, 178, 70], rough: [34, 108, 52], green: [136, 214, 100], sand: [242, 224, 160], water: [52, 150, 230], out: null,
};
/** The mown stripes of the fairway, in metres, and how much darker every other one is. */
const STRIPE = 12, STRIPE_SHADE = 0.9;
/** How much the slopes catch the light. */
const RELIEF = 1.6;

/** The picture being painted: four numbers for each pixel (red, green, blue and alpha, 0 to 255). */
interface Picture {
    pixels: Uint8Array;
    width: number;
    height: number;
}

/** Paints the course as seen from above. It is slow, so it is done once for each view. */
export function paintCourse({ ground, trees }: Playfield, view: MapView): Texture {
    const { width, height } = view;
    const picture: Picture = { pixels: new Uint8Array(width * height * 4), width, height };
    paintGround(picture, ground, view);
    for (const tree of trees?.trees ?? []) {
        if (ground.surface(tree.x, tree.z) !== "out") paintTree(picture, tree, view);
    }
    return Texture.create(Resources.for().gl!, width, height, picture.pixels);
}

/** The colour of each surface, with the stripes of the fairway and the light on the slopes. */
function paintGround({ pixels, width, height }: Picture, ground: Ground, view: MapView): void {
    const normal = [0, 1, 0];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const spot = view.toCourse(x + 0.5, y + 0.5);
            const surface = ground.surface(spot.x, spot.z), color = COLORS[surface];
            // Out of bounds is left clear.
            if (!color) continue;
            ground.normal(spot.x, spot.z, normal);
            const slopeLight = Math.max(0.7, 1 - (normal[0] + normal[2]) * RELIEF);
            const metresUp = (height - y) / view.scale;
            const isDarkStripe = surface === "fairway" && Math.floor(metresUp / STRIPE) % 2 === 0;
            const light = slopeLight * (isDarkStripe ? STRIPE_SHADE : 1);

            const pixel = (y * width + x) * 4;
            for (let channel = 0; channel < 3; channel++) pixels[pixel + channel] = Math.min(255, color[channel] * light);
            pixels[pixel + 3] = 255;
        }
    }
}

/** A crown with its shadow at one side and the light at the other. */
function paintTree(picture: Picture, tree: Tree, view: MapView): void {
    const [x, y] = view.toMap(tree), radius = Math.max(1.5, tree.crownRadius * view.scale);
    paintDisc(picture, x + radius * 0.25, y + radius * 0.3, radius, [0, 30, 10], 0.35);
    paintDisc(picture, x, y, radius, [23, 80, 44]);
    paintDisc(picture, x - radius * 0.25, y - radius * 0.25, radius * 0.55, [42, 112, 64]);
}

/** A disc with a soft edge over what is painted. */
function paintDisc({ pixels, width, height }: Picture, centreX: number, centreY: number, radius: number, color: Rgb, alpha = 1): void {
    const left = Math.max(0, Math.floor(centreX - radius - 1)), right = Math.min(width, Math.ceil(centreX + radius + 1));
    const top = Math.max(0, Math.floor(centreY - radius - 1)), bottom = Math.min(height, Math.ceil(centreY + radius + 1));
    for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
            const inside = radius - Math.hypot(x + 0.5 - centreX, y + 0.5 - centreY);
            const cover = Math.min(1, Math.max(0, inside + 0.5)) * alpha;
            if (!cover) continue;
            const pixel = (y * width + x) * 4;
            for (let channel = 0; channel < 3; channel++) pixels[pixel + channel] += (color[channel] - pixels[pixel + channel]) * cover;
            pixels[pixel + 3] = Math.max(pixels[pixel + 3], cover * 255);
        }
    }
}
