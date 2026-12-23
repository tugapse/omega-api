import type { CarOffer } from "../cars/CarOffer";
import type { Entry } from "../gameplay/RaceField";
import { ComputerDriver } from "../rules/ComputerDriver";
import { Cup } from "../rules/Cup";
import type { Session } from "../rules/Session";

/** Who goes to the grid: the player, and the rivals that the mode brings. */
export class Lineup {
    /** A colour for each rival, so they are told apart whatever they drive. */
    static readonly PAINTS: [number, number, number][] = [[0.2, 0.6, 1], [1, 0.75, 0.15], [0.3, 0.85, 0.4], [0.65, 0.35, 0.95], [1, 0.45, 0.15], [0.95, 0.25, 0.45]];
    /** Where each rival likes to drive: metres from the middle of the road. */
    static readonly LANES = [-3, 3, -1.5, 1.5, 0, 0];
    /** The pace of the rivals in a single race. */
    static readonly RACE_PACE: [number, number] = [0.1, 0.58];

    constructor(private readonly garage: readonly CarOffer[]) { }

    /** Six drivers of the computer, to watch behind the menu. */
    forShow(): Entry[] {
        return this.rivals([0.9, 0.5, 0.6, 0.7, 0.8, 0.4], (i) => this.garage[i % this.garage.length]);
    }

    /** The player and whoever the session's mode brings. */
    forSession(session: Session): Entry[] {
        const mine = this.offer(session.car);
        const player: Entry = { name: "You", carPrefab: mine.carPrefab, driver: null };
        if (session.mode === "trial") return [player];
        const cup = session.championship?.cup;
        // In a single race everyone has the same car.
        const carOf = (i: number) => (cup ? this.offer(cup.cars[i]) : mine);
        return [player, ...this.rivals(Cup.paces(cup?.pace ?? Lineup.RACE_PACE), carOf)];
    }

    private offer(title: string): CarOffer {
        return this.garage.find((one) => one.title === title) ?? this.garage[0];
    }

    private rivals(paces: number[], carOf: (index: number) => CarOffer): Entry[] {
        return paces.map((pace, i) => ({
            name: Cup.RIVALS[i] ?? "Omega",
            carPrefab: carOf(i).carPrefab,
            paint: Lineup.PAINTS[i],
            driver: new ComputerDriver(pace, Lineup.LANES[i]),
        }));
    }
}
