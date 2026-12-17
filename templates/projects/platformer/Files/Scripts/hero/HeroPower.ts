import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Level } from "../level/Level";
import { Hero } from "./Hero";
import { SparkShooter } from "./SparkShooter";

export type Power = "small" | "big" | "spark";

/** What the hero can take: its size, the sparks, the star, and the moment without harm after a hit. */
export class HeroPower extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "HeroPower", type: ClassType.EntityBehaviour, path: "Platformer/Hero",
        description: "The hero's power-ups: big, with sparks, and the star.",
    };

    /** Seconds without harm after losing a power. */
    hurtTime = new NumberRange(2, 0, 6, 0.1);
    /** Seconds a star lasts. */
    starTime = new NumberRange(8, 1, 30, 0.5);

    _power: Power = "small";
    /** Seconds left without harm, and of the star. */
    _hurt = 0;
    _star = 0;
    /** Waiting for room above to grow. */
    private _growing = false;
    private _runHeld = false;

    constructor() {
        super("HeroPower");
    }

    get isBig(): boolean {
        return this._power !== "small";
    }

    reset(): void {
        this._power = "small";
        this._hurt = this._star = 0;
        this._growing = this._runHeld = false;
    }

    /** Called by the hero at the start of each step. */
    step(dt: number, run: boolean): void {
        this._hurt = Math.max(0, this._hurt - dt);
        this._star = Math.max(0, this._star - dt);
        if (this._growing) this.grow();
        if (this._power === "spark" && run && !this._runHeld) this.need(SparkShooter).shoot();
        this._runHeld = run;
    }

    takeBattery(): void {
        if (!this.isBig) this.become("big");
    }

    takeThruster(): void {
        this.become("spark");
    }

    takeStar(): void {
        this._star = this.starTime.value;
    }

    /** Takes a hit in the hero's place. Returns false when nothing is left to take it. */
    absorb(): boolean {
        if (this._star > 0 || this._hurt > 0) return true;
        if (!this.isBig) return false;
        this._power = "small";
        this._growing = false;
        this._hurt = this.hurtTime.value;
        const hero = this.need(Hero);
        hero.resize(false);
        this.need(Level).announce("shrink", hero._body.x, hero._body.y);
        return true;
    }

    private become(power: Power): void {
        const wasBig = this.isBig;
        this._power = power;
        if (!wasBig) this.grow();
    }

    private grow(): void {
        const hero = this.need(Hero);
        this._growing = !hero.resize(true);
        if (!this._growing) this.need(Level).announce("grow", hero._body.x, hero._body.y);
    }
}
