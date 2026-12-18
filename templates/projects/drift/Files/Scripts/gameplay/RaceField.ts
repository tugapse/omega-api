import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Car, CarSpot } from "../cars/Car";
import { CarBody } from "../cars/CarBody";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { Spawner } from "../core/Spawner";
import { CarInput, NO_INPUT, STEP } from "../rules/car";
import { stepCar } from "../rules/carPhysics";
import { collide } from "../rules/collisions";
import { guideCurve } from "../rules/driver";
import { held, makeRace, Race, RaceEvent, updateRace } from "../rules/race";
import { Rival, rivalDrive } from "../rules/rival";
import { Track } from "../rules/trackLine";
import { keepOnTrack, Place } from "../rules/trackPlace";

/** At most this many steps a frame: after a hiccup the race goes on from where it was. */
const MAX_STEPS = 24;

/** Who goes to the grid. Without a driver, the car is the player's. */
export interface Entry {
    name: string;
    carPrefab: string;
    paint?: [number, number, number];
    driver: Rival | null;
}

/** A car in the race. */
export interface Racer {
    name: string;
    car: Car;
    driver: Rival | null;
    race: Race;
    place: Place & { hit: number };
}

/** What a step did to the first car: how hard it hit something, and whether that was a wall. */
export interface PlayerStep {
    racer: Racer;
    event: RaceEvent;
    hit: number;
    wallHit: number;
}

/** The cars on the track. It moves them all together, a short step at a time. */
export class RaceField extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceField", type: ClassType.EntityBehaviour, path: "Drift",
        description: "Puts the cars on the grid and runs the race.",
    };

    laps = new NumberRange(3, 1, 20, 1);
    /** Between the rows of the grid, and from its middle to each column. Metres. */
    rowGap = new NumberRange(8, 4, 20, 0.5);
    columnGap = new NumberRange(3, 1, 8, 0.1);

    /** The cars are on the grid and the lights are about to come on. */
    readonly onGrid = new Signal();
    readonly onPlayerStep = new Signal<PlayerStep>();

    private _track!: Track;
    private _racers: Racer[] = [];
    private _pending = 0;
    private _spawner!: Spawner;
    private _input: CarInput = NO_INPUT;
    private _running = false;
    /** The latest call for cars. */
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

    /** The first car: the player's, or the one the camera follows. */
    get player(): Racer | undefined {
        return this._racers[0];
    }

    set running(running: boolean) {
        this._running = running;
    }

    set input(input: CarInput) {
        this._input = input;
    }

    /**
     * Brings the cars to the track, the first entry last on the grid. Asking
     * again while they load drops them: the answer is false, and the later ones stay.
     */
    async line(track: Track, entries: Entry[]): Promise<boolean> {
        const request = ++this._request;
        for (const { car } of this._racers) this._spawner.remove(car.parent);
        this._racers = [];
        const racers: Racer[] = [];
        for (const { name, carPrefab, paint, driver } of entries) {
            const entity = await this._spawner.spawn(carPrefab, { name }), car = entity.getBehaviour(Car)!;
            racers.push({ name, car, driver, race: makeRace(track.length, this.laps.value, 0), place: { index: 0, along: 0, side: 0, hit: 0 } });
            if (request !== this._request) {
                for (const racer of racers) this._spawner.remove(racer.car.parent);
                return false;
            }
            if (paint) entity.getBehaviour(CarBody)?.paint(...paint);
        }
        this._track = track;
        this._racers = racers;
        this.restart();
        return true;
    }

    /** Everyone back on the grid. */
    restart(): void {
        this._racers.forEach((racer, i) => {
            racer.car.park(this.gridSpot(i));
            racer.place = keepOnTrack(this._track, racer.car.state);
            racer.race = makeRace(this._track.length, this.laps.value, racer.place.along);
            if (racer.driver) racer.driver.lane = racer.driver.offset;
        });
        this._pending = 0;
        this.onGrid.emit();
    }

    /** Two columns behind the line. */
    private gridSpot(index: number): CarSpot {
        const { samples } = this._track, slot = this._racers.length - 1 - index, row = Math.floor(slot / 2);
        const at = samples[(samples.length - 6 - Math.round(row * this.rowGap.value) + samples.length) % samples.length];
        const side = this._racers.length === 1 ? 0 : slot % 2 ? -this.columnGap.value : this.columnGap.value;
        return { x: at.x + at.nx * side, y: at.y + at.ny * side, heading: Math.atan2(at.ty, at.tx) };
    }

    /** Puts a car back on the road where it is, stopped. */
    putBack(racer: Racer): void {
        const at = this._track.samples[racer.place.index];
        racer.car.park({ x: at.x, y: at.y, heading: Math.atan2(at.ty, at.tx) });
        racer.place = keepOnTrack(this._track, racer.car.state, racer.place.index);
    }

    protected override onUpdate(dt: number): void {
        if (!this._running || !this._racers.length) return;
        this._pending = Math.min(this._pending + dt, STEP * MAX_STEPS);
        // A step may end the race and change who is in it.
        while (this._pending >= STEP && this._running) {
            this._pending -= STEP;
            this.step();
        }
        for (const { car } of this._racers) car.show();
    }

    private step(): void {
        const racers = this._racers;
        for (const racer of racers) stepCar(racer.car.state, this.inputOf(racer));
        const knocks = collide(racers.map((racer) => racer.car.state));
        racers.forEach((racer, i) => {
            racer.place = keepOnTrack(this._track, racer.car.state, racer.place.index);
            const event = updateRace(racer.race, racer.place.along, STEP);
            if (i === 0) this.onPlayerStep.emit({ racer, event, hit: Math.max(racer.place.hit, knocks[0]), wallHit: racer.place.hit });
        });
    }

    private inputOf(racer: Racer): CarInput {
        const { driver, place } = racer, car = racer.car.state;
        if (held(racer.race)) return NO_INPUT;
        if (!driver) return car.assist ? { ...this._input, guide: guideCurve(car, this._track, place) } : this._input;
        const others = this._racers.filter((other) => other !== racer).map((other) => ({ car: other.car.state, place: other.place }));
        return rivalDrive(driver, car, this._track, place, others);
    }
}
