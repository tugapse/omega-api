import { ClassMetadata, ClassType, entity, header, ParticleSystemBehaviour, range, SceneEntity, ScriptBehaviour, tooltip, unit } from "omega-game-engine";
import { RaceField } from "../gameplay/RaceField";
import { Racer } from "../gameplay/Racer";
import { CarState } from "../rules/CarState";
import { part } from "../core/parts";
import { SkidMarks } from "./SkidMarks";

/** Where a rear wheel is, on the plane of the track. */
interface WheelSpot {
    x: number;
    y: number;
}

/** Makes every car that slides leave marks and smoke. */
export class TyreEffects extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "TyreEffects", type: ClassType.EntityBehaviour, path: "Drift/Effects",
        description: "Leaves marks and smoke behind the sliding cars.",
    };

    @header("Smoke")
    @tooltip("The particle system of the smoke: change there how a puff looks.")
    @entity(ParticleSystemBehaviour)
    smoke: SceneEntity | null = null;

    @tooltip("Puffs a second, when a car slides its most.")
    @range(0, 60, 1)
    puffs = 16;

    @tooltip("Cars further than this from the player make no smoke.")
    @unit("m") @range(0, 300, 5)
    smokeReach = 60;

    @header("Rear wheels")
    @tooltip("How far behind the middle of the car the rear wheels are.")
    @unit("m") @range(0, 4, 0.05)
    axleBack = 1.15;

    @tooltip("How far each rear wheel is from the middle of the car.")
    @unit("m") @range(0, 2, 0.05)
    axleSide = 0.85;

    /** Where each car's wheels last left a mark. */
    private _last = new Map<Racer, (WheelSpot | null)[]>();
    /** Puffs owed, a part of one at a time. */
    private _owed = 0;

    protected override onStart(): void {
        this.own(this.need(RaceField).onGrid.on(() => this.clear()));
    }

    override update(dt: number): void {
        const field = this.need(RaceField), player = field.player?.car.state;
        if (!player) return;
        for (const racer of field.racers) {
            const car = racer.car.state, slide = TyreEffects.slideOf(car), wheels = this.wheels(car);
            this.mark(racer, wheels, slide);
            const near = Math.hypot(car.x - player.x, car.y - player.y) < this.smokeReach;
            if (near && slide > 0.55) this.leaveSmoke(car, wheels, slide * dt);
        }
    }

    private clear(): void {
        this._last.clear();
        this.need(SkidMarks).clear();
        part(this.smoke, ParticleSystemBehaviour).stop({ clear: true });
    }

    /** How hard the rear tyres slide, 0 to 1. */
    private static slideOf(car: CarState): number {
        if (car.isDrifting) return Math.min(1, 0.4 + Math.abs(car.driftAngle) * 1.5);
        return car.isSkidding ? 0.45 : 0;
    }

    private wheels(car: CarState): WheelSpot[] {
        const cos = Math.cos(car.heading), sin = Math.sin(car.heading), back = this.axleBack;
        return [1, -1].map((side) => {
            const out = this.axleSide * side;
            return { x: car.x - cos * back - sin * out, y: car.y - sin * back + cos * out };
        });
    }

    /** A piece of mark from where each wheel was, once it has gone a piece's length. */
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

    private leaveSmoke(car: CarState, wheels: WheelSpot[], slide: number): void {
        const smoke = part(this.smoke, ParticleSystemBehaviour);
        for (this._owed += slide * this.puffs; this._owed >= 1; this._owed--) {
            const wheel = wheels[Math.random() < 0.5 ? 0 : 1];
            // It goes a little of the way with the car.
            smoke.emit(1, { origin: [wheel.x, 0.35, -wheel.y], push: [car.vx * 0.15, 0, -car.vy * 0.15] });
        }
    }
}
