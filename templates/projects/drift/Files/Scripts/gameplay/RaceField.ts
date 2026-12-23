import { ClassMetadata, ClassType, header, range, unit } from "omega-game-engine";
import { Car } from "../cars/Car";
import { CarBody } from "../cars/CarBody";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { Spawner } from "../core/Spawner";
import { CarCollisions } from "../rules/CarCollisions";
import { CarInput } from "../rules/CarInput";
import { CarPhysics } from "../rules/CarPhysics";
import { CarSpot } from "../rules/CarState";
import { ComputerDriver } from "../rules/ComputerDriver";
import { RaceEvent } from "../rules/Race";
import { Track } from "../rules/Track";
import { Racer } from "./Racer";

/** At most this many steps a frame: after a hiccup the race goes on from where it was. */
const MOST_STEPS = 24;

/** Who goes to the grid. Without a driver, the car is the player's. */
export interface Entry {
    name: string;
    carPrefab: string;
    paint?: [number, number, number];
    driver: ComputerDriver | null;
}

/** What a step did to the first car: what happened in its race, and how hard it hit a car or a wall. */
export interface PlayerStep {
    racer: Racer;
    event: RaceEvent;
    hit: number;
    wallHit: number;
}

/**
 * The cars on the track. It moves them all together a fixed step at a time
 * (`CarPhysics.STEP`), so the race is the same at any frame rate, and shows
 * them between their last two steps.
 */
export class RaceField extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceField", type: ClassType.EntityBehaviour, path: "Drift",
        description: "Puts the cars on the grid and runs the race.",
    };

    @header("Race")
    @range(1, 20, 1)
    laps = 3;

    @header("Grid")
    @unit("m") @range(4, 20, 0.5)
    rowGap = 8;

    @unit("m") @range(1, 8, 0.1)
    columnGap = 3;

    /** The cars are on the grid and the lights are about to come on. */
    readonly onGrid = new Signal();
    /** A step of the race moved the first car. */
    readonly onPlayerStep = new Signal<PlayerStep>();
    /** The cars were moved and shown, this frame: what follows them goes after it. */
    readonly onShown = new Signal<number>();

    /** Whether the race moves. */
    running = false;
    /** What the player does with the controls. */
    input = CarInput.none();

    private _track!: Track;
    private _racers: Racer[] = [];
    private _spawner!: Spawner;
    /** Time not yet stepped (s). */
    private _pending = 0;
    /** The latest call for cars: an older one still loading gives up. */
    private _request = 0;

    constructor() {
        super("RaceField");
    }

    protected override onStart(): void {
        this._spawner = new Spawner(this.scene);
    }

    get track(): Track {
        return this._track;
    }

    get racers(): readonly Racer[] {
        return this._racers;
    }

    /** The first car: the player's, or the one the camera follows behind the menu. */
    get player(): Racer | undefined {
        return this._racers[0];
    }

    /**
     * Brings the cars to the track, the first entry last on the grid. Asking
     * again while they load drops them: the answer is false, and the later ones stay.
     */
    async line(track: Track, entries: Entry[]): Promise<boolean> {
        const request = ++this._request;
        this.removeCars();
        const racers: Racer[] = [];
        for (const entry of entries) {
            const entity = await this._spawner.spawn(entry.carPrefab, { name: entry.name });
            racers.push(new Racer(entry.name, entity.getBehaviour(Car)!, entry.driver, track, this.laps));
            if (request !== this._request) {
                for (const racer of racers) this._spawner.remove(racer.car.parent);
                return false;
            }
            if (entry.paint) entity.getBehaviour(CarBody)?.paint(...entry.paint);
        }
        this._track = track;
        this._racers = racers;
        this.restart();
        return true;
    }

    /** Everyone back on the grid. */
    restart(): void {
        this._racers.forEach((racer, i) => racer.lineUp(this._track, this.laps, this.gridSpot(i)));
        this._pending = 0;
        this.onGrid.emit();
    }

    /** Puts a car back on the road where it is, stopped. */
    putBack(racer: Racer): void {
        const at = this._track.samples[racer.place.index];
        racer.car.park({ x: at.x, y: at.y, heading: Math.atan2(at.ty, at.tx) });
        racer.place = this._track.keepInside(racer.car.state, racer.place.index);
    }

    protected override onUpdate(dt: number): void {
        if (!this.running || !this._racers.length) return;
        this._pending = Math.min(this._pending + dt, CarPhysics.STEP * MOST_STEPS);
        // A step may end the race and stop it.
        while (this._pending >= CarPhysics.STEP && this.running) {
            this._pending -= CarPhysics.STEP;
            this.step();
        }
        const between = this._pending / CarPhysics.STEP;
        for (const racer of this._racers) racer.car.show(between);
        this.onShown.emit(dt);
    }

    private step(): void {
        const racers = this._racers;
        racers.forEach((racer) => {
            const others = racers.filter((other) => other !== racer).map((other) => other.asOther);
            racer.car.drive(racer.inputFrom(this.input, this._track, others));
        });
        const knocks = CarCollisions.resolve(racers.map((racer) => racer.car.state));
        racers.forEach((racer, i) => {
            const event = racer.follow(this._track, CarPhysics.STEP);
            if (i > 0) return;
            const wallHit = racer.place.wallHit;
            this.onPlayerStep.emit({ racer, event, hit: Math.max(wallHit, knocks[0]), wallHit });
        });
    }

    /** Two columns behind the start line, the first entry last. */
    private gridSpot(index: number): CarSpot {
        const samples = this._track.samples, count = samples.length;
        const slot = this._racers.length - 1 - index, row = Math.floor(slot / 2);
        const at = samples[(count - 6 - Math.round(row * this.rowGap) + count) % count];
        let side = 0;
        if (this._racers.length > 1) side = slot % 2 ? -this.columnGap : this.columnGap;
        return { x: at.x + at.nx * side, y: at.y + at.ny * side, heading: Math.atan2(at.ty, at.tx) };
    }

    private removeCars(): void {
        for (const racer of this._racers) this._spawner.remove(racer.car.parent);
        this._racers = [];
    }
}
