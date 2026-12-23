import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Track } from "../rules/Track";
import { Props, PropSpot, SeededRandom } from "./Props";

/** Copies of a model in a ring far round the track, such as mountains. */
export class RingOfProps extends Props {
    static metadata: ClassMetadata = {
        name: "RingOfProps", type: ClassType.RenderBehaviour, path: "Drift/Track",
        description: "Puts copies of a model in a ring round the track.",
    };

    count = new NumberRange(24, 1, 200, 1);
    /** Metres from the track's furthest point. */
    beyond = new NumberRange(200, 0, 1000, 10);

    /** They are too far for their shadows to be seen. */
    override castShadows = false;

    protected spots({ samples }: Track, random: SeededRandom): PropSpot[] {
        const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
        const cx = middle(samples.map((s) => s.x)), cy = middle(samples.map((s) => s.y));
        const radius = Math.max(...samples.map((s) => Math.hypot(s.x - cx, s.y - cy))) + this.beyond.value;
        return Array.from({ length: this.count.value }, (_, i) => {
            const angle = ((i + random.next() * 0.4) / this.count.value) * Math.PI * 2;
            return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius, turn: random.next() * Math.PI * 2, ...this.size(random) };
        });
    }
}
