import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Track } from "../rules/Track";
import { Props, PropSpot, SeededRandom } from "./Props";

/** Copies of a model scattered over the land round the track, clear of its walls. */
export class ScatteredProps extends Props {
    static metadata: ClassMetadata = {
        name: "ScatteredProps", type: ClassType.RenderBehaviour, path: "Drift/Track",
        description: "Scatters copies of a model round the track.",
    };

    /** Metres between the copies, and the share of the places that has one. */
    spacing = new NumberRange(16, 4, 100, 1);
    share = new NumberRange(0.5, 0, 1, 0.01);
    /** Metres kept free past the walls. */
    clear = new NumberRange(4, 0, 100, 1);
    /** How far from the track they go. */
    reach = new NumberRange(150, 10, 500, 10);
    /** How many times higher they get at the far end of the reach: a skyline. */
    rise = new NumberRange(1, 0.1, 5, 0.1);

    protected spots({ samples, wall }: Track, random: SeededRandom): PropSpot[] {
        const step = this.spacing.value, reach = this.reach.value, out: PropSpot[] = [];
        const xs = samples.map((s) => s.x), ys = samples.map((s) => s.y);
        for (let gx = Math.min(...xs) - reach; gx < Math.max(...xs) + reach; gx += step) {
            for (let gy = Math.min(...ys) - reach; gy < Math.max(...ys) + reach; gy += step) {
                const x = gx + (random.next() - 0.5) * step * 0.7, y = gy + (random.next() - 0.5) * step * 0.7;
                const spot = { x, y, turn: random.next() * Math.PI * 2, ...this.size(random) };
                if (random.next() > this.share.value) continue;
                let off = Infinity;
                for (let i = 0; i < samples.length; i += 3) off = Math.min(off, Math.hypot(samples[i].x - x, samples[i].y - y));
                if (off < wall + this.clear.value + spot.width / 2 || off > reach) continue;
                spot.height *= 1 + (this.rise.value - 1) * (off / reach);
                out.push(spot);
            }
        }
        return out;
    }
}
