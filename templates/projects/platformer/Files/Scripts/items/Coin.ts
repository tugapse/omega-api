import { ClassMetadata, ClassType } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Actor } from "../level/Actor";

/** A coin that turns until the hero touches it. The entity is at its middle. */
export class Coin extends Actor {
    static metadata: ClassMetadata = {
        name: "Coin", type: ClassType.EntityBehaviour, path: "Platformer/Items",
        description: "A coin for the hero to take.",
    };

    override readonly _order: number = 20;
    /** How close the hero has to come. */
    reach = 0.3;
    /** Degrees a second. */
    turn = 180;
    private _time = 0;

    constructor(className = "Coin") {
        super(className);
    }

    override step(_dt: number): void {
        if (!this._present) return;
        const hero = this.need(Hero), b = hero._body, { x, y } = this._home;
        const near = Math.abs(x - b.x) < b.w / 2 + this.reach && y > b.y - this.reach && y < b.y + b.h + this.reach;
        if (near) this.take(hero);
    }

    /** The block under it was hit. */
    shakenOff(column: number, row: number): void {
        if (this._present && Math.floor(this._home.x) === column && Math.floor(this._home.y) === row) this.take(this.need(Hero));
    }

    protected take(hero: Hero): void {
        this._present = false;
        hero._score.addCoin(this._home.x, this._home.y);
    }

    override refresh(dt: number): void {
        if (!this.shown) return;
        this._time += dt;
        const { x, y } = this._home;
        this.place(x, y + Math.sin(this._time * 3 + x) * 0.05);
        this.transform.setLocalRotation(0, this._time * this.turn + x * 40, 0);
    }
}
