import { CarInput } from "./CarInput";
import { CarPhysics } from "./CarPhysics";
import { CarState } from "./CarState";
import { Track } from "./Track";
import { TrackPlace } from "./TrackPlace";

/** Another car on the track, as a driver sees it. */
export interface OtherCar {
    car: CarState;
    place: TrackPlace;
}

/**
 * A driver of the computer. It keeps to its own line across the road, moves
 * over to pass a car close ahead, and goes as fast as the bends ahead allow.
 * Its pace (0 to 1) sets how much of the grip it dares to use and how close
 * to the top speed it goes.
 */
export class ComputerDriver {
    /** How far ahead (m) it looks to steer: this much, and more with the speed. */
    static readonly LOOK = 6;
    static readonly LOOK_PER_SPEED = 0.45;
    /** How hard it turns the wheel towards the point it looks at. */
    static readonly STEER_GAIN = 2.4;
    /** A car this close ahead (m), and this close across (m), is passed. */
    static readonly PASS_AHEAD = 14;
    static readonly PASS_ACROSS = 2.8;

    /** The line it is on now (m from the middle, positive left): it moves to pass. */
    lane: number;

    constructor(readonly pace = 0.5, readonly offset = 0) {
        this.lane = offset;
    }

    /** Back to its own line, for a new race. */
    reset(): void {
        this.lane = this.offset;
    }

    drive(car: CarState, track: Track, place: TrackPlace, others: readonly OtherCar[] = []): CarInput {
        this.moveLane(track, place, others);
        const forward = car.forwardSpeed;
        const wanted = Math.min(this.safeSpeed(car, track, place), car.spec.topSpeed * (0.78 + 0.22 * this.pace));
        const throttle = forward < wanted - 0.5 ? 1 : forward < wanted ? 0.4 : 0;
        const brake = forward > wanted + 1.5 ? Math.min(1, (forward - wanted) / 6) : 0;
        return new CarInput(throttle, brake, this.steer(car, track, place), false);
    }

    /** Over to the other side of a car close ahead, then back to its own line. */
    private moveLane(track: Track, place: TrackPlace, others: readonly OtherCar[]): void {
        let wanted = this.offset;
        for (const other of others) {
            const ahead = place.gapTo(other.place, track.length);
            const inTheWay = Math.abs(other.place.side - this.lane) < ComputerDriver.PASS_ACROSS;
            if (ahead > 0 && ahead < ComputerDriver.PASS_AHEAD && inTheWay) {
                wanted = other.place.side > 0 ? other.place.side - 3.6 : other.place.side + 3.6;
            }
        }
        const room = track.half - 1.8;
        wanted = Math.max(-room, Math.min(room, wanted));
        const most = 2.5 * CarPhysics.STEP * 2;
        this.lane += Math.max(-most, Math.min(most, wanted - this.lane));
    }

    /** Towards a point of its line a little ahead. Steer is +1 to the right; angles are positive to the left. */
    private steer(car: CarState, track: Track, place: TrackPlace): number {
        const look = ComputerDriver.LOOK + Math.max(0, car.forwardSpeed) * ComputerDriver.LOOK_PER_SPEED;
        const at = track.sampleAhead(place.index, look);
        const x = at.x + at.nx * this.lane, y = at.y + at.ny * this.lane;
        const angle = Math.atan2(y - car.y, x - car.x) - car.heading;
        const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
        return Math.max(-1, Math.min(1, -turn * ComputerDriver.STEER_GAIN));
    }

    /** The fastest speed (m/s) it can go now and still slow down for every bend ahead. */
    private safeSpeed(car: CarState, track: Track, place: TrackPlace): number {
        const spec = car.spec, nerve = 0.75 + 0.2 * this.pace;
        const grip = spec.cornering * CarPhysics.GRAVITY * nerve, braking = spec.braking * 0.5;
        const reach = 50 + Math.max(0, car.forwardSpeed) * 1.5;
        let best = spec.topSpeed;
        for (let distance = 0; distance <= reach; distance += 3) {
            const bend = Math.abs(track.sampleAhead(place.index, distance).bend);
            const corner = bend > 1e-4 ? Math.sqrt(grip / bend) : spec.topSpeed;
            best = Math.min(best, Math.sqrt(corner * corner + 2 * braking * distance));
        }
        return best;
    }
}
