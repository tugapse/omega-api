import { header, INSTANCE_FLOATS, InstancedMeshRendererBehaviour, Instancing, JsonSerializedData, NumberRange, tooltip } from "omega-game-engine";
import { Track } from "../rules/Track";
import { RaceTrack } from "./RaceTrack";

/** Where a copy of the prop stands, on the plane of the track. */
export interface PropSpot {
    x: number;
    y: number;
    turn: number;
    width: number;
    height: number;
}

/** Random numbers that are the same every time for the same seed. */
export class SeededRandom {
    private state: number;

    constructor(seed: number) {
        this.state = Math.max(1, Math.round(seed)) % 2147483647;
    }

    /** A number from 0 to 1. */
    next(): number {
        this.state = (this.state * 16807) % 2147483647;
        return this.state / 2147483647;
    }
}

/**
 * Many copies of one model beside the track, drawn in one go. They are placed
 * again when the road or a number changes, and only the numbers are saved.
 */
export abstract class Props extends InstancedMeshRendererBehaviour {
    @header("Copies")
    @tooltip("Another number places them differently.")
    seed = new NumberRange(1, 1, 999, 1);

    @header("Size")
    @tooltip("The least and the most that a copy is scaled.")
    widthFrom = new NumberRange(1, 0.1, 200, 0.1);
    widthTo = new NumberRange(1, 0.1, 200, 0.1);
    heightFrom = new NumberRange(1, 0.1, 200, 0.1);
    heightTo = new NumberRange(1, 0.1, 200, 0.1);

    private _placed = "";

    /** Where the copies go. */
    protected abstract spots(track: Track, random: SeededRandom): PropSpot[];

    override update(elapsed: number): void {
        super.update(elapsed);
        const track = RaceTrack.of(this.parent.scene);
        // The bounds of the copies need the model, which comes from a file.
        if (!track?.version || !this.mesh?.meshData) return;
        const wanted = JSON.stringify([track.version, this.numbers()]);
        if (wanted === this._placed) return;
        this._placed = wanted;
        const spots = this.spots(track.line, new SeededRandom(this.seed.value)), data = new Float32Array(spots.length * INSTANCE_FLOATS);
        spots.forEach((spot, i) => Instancing.pack(data, i, spot.x, 0, -spot.y, spot.turn, spot.width, spot.height));
        this.setInstances(data);
    }

    protected size(random: SeededRandom): { width: number; height: number } {
        const between = (from: NumberRange, to: NumberRange) => from.value + (to.value - from.value) * random.next();
        return { width: between(this.widthFrom, this.widthTo), height: between(this.heightFrom, this.heightTo) };
    }

    private ranges(): [string, NumberRange][] {
        return Object.entries(this).filter((field): field is [string, NumberRange] => field[1] instanceof NumberRange);
    }

    private numbers(): Record<string, number> {
        return Object.fromEntries(this.ranges().map(([name, range]) => [name, range.value]));
    }

    override toJsonObject(): JsonSerializedData {
        return { ...super.toJsonObject(), numbers: this.numbers() };
    }

    override fromJson(json: JsonSerializedData): void {
        super.fromJson(json);
        for (const [name, range] of this.ranges()) range.value = json["numbers"]?.[name] ?? range.value;
    }
}
