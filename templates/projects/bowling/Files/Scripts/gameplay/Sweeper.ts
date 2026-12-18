import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { Vec, Vec3 } from "../core/Vec";
import { Pin } from "./Pin";
import { PinDeck } from "./PinDeck";

/** The moments of a sweep, in seconds. */
const CLEAR_AT = 0.55, RACK_AT = 1.2, END_AT = 1.4;

/** What the next ball needs on the deck. */
export interface SweepPlan {
    /** A new rack; otherwise the pins still standing go back down. */
    fresh: boolean;
    /** Only these numbers, when the rack is not all ten. */
    rack?: number[];
}

/**
 * The pinsetter's bar: lifts the standing pins, sweeps the fallen ones into
 * the pit and sets the next rack. It rests where it was placed in the scene.
 */
export class Sweeper extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Sweeper", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "The bar that clears the fallen pins and sets the next rack.",
    };

    /** How far towards the pit it pushes. Metres. */
    reach = new NumberRange(1.85, 0.5, 3, 0.05);
    /** How high it lifts the pins that stay. Metres. */
    lift = new NumberRange(0.32, 0.1, 1, 0.01);

    /** The fallen pins are off the deck: what stands on the lane can change out of sight. */
    readonly onCleared = new Signal();
    readonly onDone = new Signal();

    private _deck!: PinDeck;
    private _rest: Vec3 = [0, 0, 0];
    private _time = -1;
    private _plan: SweepPlan = { fresh: true };
    private _lifted: { pin: Pin; spot: Vec3 }[] = [];

    constructor() {
        super("Sweeper");
    }

    protected override onStart(): void {
        this._deck = this.need(PinDeck);
        this._rest = Vec.of(this.transform.localPosition);
    }

    sweep(plan: SweepPlan): void {
        this._plan = plan;
        this._lifted = plan.fresh ? [] : this._deck.standing.map((pin) => ({ pin, spot: pin.position }));
        this._time = 0;
    }

    /** Back to rest at once, without finishing. */
    cancel(): void {
        this._time = -1;
        this.transform.setLocalPosition(...this._rest);
    }

    protected override onUpdate(dt: number): void {
        if (this._time < 0) return;
        const before = this._time, now = (this._time += dt);
        const passed = (moment: number) => before <= moment && now > moment;
        this.moveBar(now);
        this.movePins(now);
        if (passed(CLEAR_AT)) this.clear();
        if (passed(RACK_AT) && this._plan.fresh) this._deck.rack(this._plan.rack);
        if (now > END_AT) {
            this.cancel();
            this.onDone.emit();
        }
    }

    private moveBar(t: number): void {
        const [x, y, z] = this._rest;
        const down = Ease.smooth(t / 0.3) - Ease.smooth((t - 0.8) / 0.3);
        const back = Ease.smooth((t - 0.3) / 0.5) - Ease.smooth((t - 1) / 0.2);
        this.transform.setLocalPosition(x, y - down * (y - 0.08), z - back * this.reach.value);
    }

    private movePins(t: number): void {
        const up = this.lift.value * (Ease.smooth((t - 0.05) / 0.25) - Ease.smooth((t - 1.1) / 0.25));
        for (const { pin, spot } of this._lifted) pin.stand([spot[0], up, spot[2]]);
    }

    private clear(): void {
        const kept = new Set(this._lifted.map((l) => l.pin));
        for (const pin of this._deck.pins) if (!kept.has(pin)) pin.stow();
        this.onCleared.emit();
    }
}
