import { NumberRange } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Actor } from "../level/Actor";
import { Body, makeBody, moveBody, overlap } from "../rules/body";
import { POINTS } from "../rules/points";

const ITEM = { size: 0.7, rise: 0.6, gravity: 40, maxFall: 20 };

/** Something that comes up out of a block and gives the hero a power. */
export abstract class Item extends Actor {
    override readonly _order: number = 30;
    /** How fast it moves away, once it is out. */
    speed = new NumberRange(0, 0, 10, 0.1);
    /** How high it bounces, in m/s; 0 stays on the ground. */
    bounce = new NumberRange(0, 0, 20, 0.5);
    protected _time = 0;
    private _body: Body = makeBody(0, 0, ITEM.size, ITEM.size);
    private _direction = 1;

    protected abstract give(hero: Hero): void;

    private get rising(): boolean {
        return this._time < ITEM.rise;
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._time = 0;
        this._direction = 1;
        this._body = makeBody(this._home.x, this._home.y, ITEM.size, ITEM.size);
    }

    override step(dt: number): void {
        if (!this._present) return;
        this._time += dt;
        const b = this._body;
        // All the way out before it moves, or the block would push it aside.
        if (this._time - dt < ITEM.rise) b.y = this._home.y + Math.min(1, this._time / ITEM.rise);
        else if (this.speed.value > 0) this.move(b, dt);
        const hero = this.need(Hero);
        if (this._time < ITEM.rise / 2 || !overlap(hero._body, b)) return;
        this._present = false;
        hero._score.add(POINTS.item);
        this.give(hero);
        this.level.announce("power", b.x, b.y);
    }

    private move(b: Body, dt: number): void {
        b.vx = this._direction * this.speed.value;
        b.vy = Math.max(-ITEM.maxFall, b.vy - ITEM.gravity * dt);
        const contacts = moveBody(this.level._grid, b, dt);
        if (contacts.wallLeft || contacts.wallRight) this._direction = -this._direction;
        if (contacts.landed && this.bounce.value > 0) b.vy = this.bounce.value;
        if (b.y < -3) this._present = false;
    }

    override get span(): { left: number; right: number } {
        return { left: this._body.x, right: this._body.x };
    }

    override refresh(_dt: number): void {
        this.place(this._body.x, this._body.y, this.rising ? -0.05 : 0);
        this.transform.setLocalRotation(0, this._time * 120, 0);
    }
}
