import { Car } from "../cars/Car";
import { CarInput } from "../rules/CarInput";
import { ComputerDriver, OtherCar } from "../rules/ComputerDriver";
import { Race, RaceEvent } from "../rules/Race";
import { Track } from "../rules/Track";
import { TrackPlace } from "../rules/TrackPlace";

/** A car in the race, with who drives it (the computer, or nobody: the player) and how its race goes. */
export class Racer {
    race: Race;
    place = TrackPlace.start();

    constructor(
        readonly name: string,
        readonly car: Car,
        /** Null for the player. */
        public driver: ComputerDriver | null,
        track: Track,
        laps: number,
    ) {
        this.race = new Race(track.length, laps, 0);
    }

    /** Where it is on the track, as another driver sees it. */
    get asOther(): OtherCar {
        return { car: this.car.state, place: this.place };
    }

    /** Back on the track at a spot, stopped, for a new race. */
    lineUp(track: Track, laps: number, spot: { x: number; y: number; heading: number }): void {
        this.car.park(spot);
        this.place = track.keepInside(this.car.state);
        this.race = new Race(track.length, laps, this.place.along);
        this.driver?.reset();
    }

    /** What its driver does now: the player's input, the computer's, or nothing while the lights are on. */
    inputFrom(player: CarInput, track: Track, others: readonly OtherCar[]): CarInput {
        if (this.race.isHeld) return CarInput.none();
        if (!this.driver) return player;
        return this.driver.drive(this.car.state, track, this.place, others);
    }

    /** After a step: where it is now, and how its race moved on. Returns the race's event. */
    follow(track: Track, dt: number): RaceEvent {
        this.place = track.keepInside(this.car.state, this.place.index);
        return this.race.update(this.place.along, dt);
    }
}
