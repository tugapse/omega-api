import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Track } from "../rules/Track";
import { Props, PropSpot, SeededRandom } from "./Props";

/** Copies of a model in a row along both walls, facing the road: lamps, fences, flags. */
export class RowOfProps extends Props {
    static metadata: ClassMetadata = {
        name: "RowOfProps", type: ClassType.RenderBehaviour, path: "Drift/Track",
        description: "Puts copies of a model along both sides of the track.",
    };

    /** Metres from one to the next. */
    every = new NumberRange(28, 2, 200, 1);
    /** Metres past the walls. */
    beyond = new NumberRange(1.4, 0, 30, 0.1);

    protected spots({ samples, length, wall }: Track, random: SeededRandom): PropSpot[] {
        const count = Math.max(1, Math.round(length / this.every.value)), offset = wall + this.beyond.value;
        return Array.from({ length: count }, (_, i) => samples[Math.floor((i * samples.length) / count)]).flatMap((at) =>
            [1, -1].map((side) => ({
                x: at.x + at.nx * offset * side, y: at.y + at.ny * offset * side,
                // Their +x looks at the road.
                turn: -Math.atan2(-at.ny * side, -at.nx * side), ...this.size(random),
            })));
    }
}
