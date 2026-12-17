import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Racer, RaceField } from "../gameplay/RaceField";
import { Car, driftAngle, speedOf } from "../rules/car";
import { isDrifting } from "../rules/driftScore";
import { SkidMarks } from "./SkidMarks";
import { TyreSmoke } from "./TyreSmoke";

interface WheelSpot {
    x: number;
    y: number;
}

/** Makes every car that slides leave marks and smoke. */
export class TyreEffects extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "TyreEffects", type: ClassType.EntityBehaviour, path: "Drift/Effects",
        description: "Leaves marks and smoke behind the sliding cars.",
    };

    /** Puffs a second, when a car slides its most. */
    puffs = new NumberRange(16, 0, 60, 1);
    /** Cars further than this from the player make no smoke. Metres. */
    smokeReach = new NumberRange(60, 0, 300, 5);
    /** Where the rear wheels are: behind the middle of the car, and to each side. Metres. */
    axleBack = new NumberRange(1.15, 0, 4, 0.05);
    axleSide = new NumberRange(0.85, 0, 2, 0.05);

    private _last = new Map<Racer, (WheelSpot | null)[]>();
    private _owed = 0;

    constructor() {
        super("TyreEffects");
    }

    protected override onStart(): void {
        this.own(this.need(RaceField).onGrid.on(() => this.clear()));
    }

    private clear(): void {
        this._last.clear();
        this.need(SkidMarks).clear();
        this.need(TyreSmoke).clear();
    }

    protected override onUpdate(dt: number): void {
        const { racers, player } = this.need(RaceField);
        for (const racer of racers) {
            const car = racer.car.state, slide = TyreEffects.slideOf(car), wheels = this.wheels(car);
            this.mark(racer, wheels, slide);
            const near = Math.hypot(car.x - player!.car.state.x, car.y - player!.car.state.y) < this.smokeReach.value;
            if (near && slide > 0.55) this.smoke(car, wheels, slide * dt);
        }
    }

    /** How hard the rear tyres slide, 0 to 1. */
    private static slideOf(car: Car): number {
        if (isDrifting(car)) return Math.min(1, 0.4 + Math.abs(driftAngle(car)) * 1.5);
        return car.rearLoad > 1.02 && speedOf(car) > 4 ? 0.45 : 0;
    }

    private wheels({ x, y, heading }: Car): WheelSpot[] {
        const cos = Math.cos(heading), sin = Math.sin(heading), back = this.axleBack.value;
        return [1, -1].map((side) => {
            const out = this.axleSide.value * side;
            return { x: x - cos * back - sin * out, y: y - sin * back + cos * out };
        });
    }

    private mark(racer: Racer, wheels: WheelSpot[], slide: number): void {
        const last = this._last.get(racer) ?? [null, null];
        this._last.set(racer, wheels.map((wheel, i) => {
            const from = last[i];
            if (slide < 0.25) return null;
            if (from && Math.hypot(wheel.x - from.x, wheel.y - from.y) < SkidMarks.LENGTH) return from;
            if (from) this.need(SkidMarks).lay(from, wheel);
            return wheel;
        }));
    }

    private smoke(car: Car, wheels: WheelSpot[], slide: number): void {
        const jitter = (size: number) => (Math.random() - 0.5) * size;
        for (this._owed += slide * this.puffs.value; this._owed >= 1; this._owed--) {
            const { x, y } = wheels[Math.random() < 0.5 ? 0 : 1];
            this.need(TyreSmoke).puff([x + jitter(0.4), 0.35, -y + jitter(0.4)], [car.vx * 0.15 + jitter(1), 0.9, -car.vy * 0.15 + jitter(1)]);
        }
    }
}
