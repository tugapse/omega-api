import { NumberRange } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Actor } from "../level/Actor";
import { Body, Contacts, makeBody, moveBody, overlap } from "../rules/body";
import { POINTS } from "../rules/points";

/** asleep: not in view yet; walk: about its business; out: knocked off, falling. */
type EnemyMood = "asleep" | "walk" | "out";

const GRAVITY = 60, MAX_FALL = 20;
/** Enemies wake up this far out of view, so that they are where the level put them when they appear. */
const WAKE_AHEAD = 2;

/**
 * An enemy. The base knows how to wake up, meet the hero and be knocked out;
 * each kind says how it moves and what a stomp does to it. The parts that
 * squash or flip hang from one called "Body". The entity is at its feet.
 */
export abstract class Enemy extends Actor {
    override readonly _order: number = 50;
    speed = new NumberRange(2, 0, 10, 0.1);
    _body: Body = makeBody(0, 0, 0.8, 0.8);
    protected _direction = -1;
    /** Seconds in the present mood. */
    protected _time = 0;
    private _mood: EnemyMood = "asleep";

    protected abstract readonly _size: { w: number; h: number };
    /** One step while it is awake. */
    protected abstract act(dt: number): void;
    /** The hero came down on it. */
    protected abstract stomped(hero: Hero): void;

    /** It moves and can be touched. */
    get inPlay(): boolean {
        return this._present && this._mood === "walk";
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._body = makeBody(this._home.x, this._home.y, this._size.w, this._size.h);
        this._mood = "asleep";
        this._direction = -1;
        this._time = 0;
    }

    override step(dt: number): void {
        if (!this._present) return;
        if (this._mood === "asleep") {
            if (this._body.x - this._body.w / 2 > this.level._view.right + WAKE_AHEAD) return;
            this._mood = "walk";
        }
        this._time += dt;
        if (this._mood === "out") return this.fall(dt);
        this.act(dt);
        if (this._body.y < -3) this._present = false;
        if (this.inPlay) this.meet(this.need(Hero));
    }

    private meet(hero: Hero): void {
        const b = hero._body, e = this._body;
        if (!overlap(b, e)) return;
        const away = b.x < e.x ? 1 : -1;
        if (hero._power._star > 0) {
            hero._score.addToChain();
            this.knockOut(away);
        } else if (b.vy <= 0 && hero._feetBefore >= e.y + e.h * 0.45) {
            this.stomped(hero);
            hero.bounceOff(e.y + e.h);
        } else {
            this.touched(hero, away);
        }
    }

    /** The hero ran into it. `away` is the side it is on, seen from the hero. */
    protected touched(hero: Hero, _away: number): void {
        hero.hurt();
    }

    /** Knocked off its feet: it flips and falls out of the level. */
    knockOut(direction: number): void {
        this._mood = "out";
        this._time = 0;
        this._direction = direction;
        this._body.vx = direction * 1.5;
        this._body.vy = 9;
        this.level.announce("knock", this._body.x, this._body.y);
    }

    /** The block it stands on was hit from below. */
    shakenOff(column: number, row: number): void {
        const b = this._body;
        const above = Math.abs(b.y - row) < 0.05 && b.x + b.w / 2 > column && b.x - b.w / 2 < column + 1;
        if (!this.inPlay || !above) return;
        this.need(Hero)._score.add(POINTS.stomp);
        this.knockOut(this._direction);
    }

    /** Moves along the ground and turns at walls. */
    protected walk(speed: number, dt: number): Contacts {
        const b = this._body;
        b.vx = this._direction * speed;
        b.vy = Math.max(-MAX_FALL, b.vy - GRAVITY * dt);
        const contacts = moveBody(this.level._grid, b, dt);
        if (contacts.wallLeft || contacts.wallRight) this._direction = -this._direction;
        return contacts;
    }

    private fall(dt: number): void {
        const b = this._body;
        b.vy -= GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -6) this._present = false;
    }

    override get span(): { left: number; right: number } {
        return { left: this._body.x - 1, right: this._body.x + 1 };
    }

    override refresh(_dt: number): void {
        const out = this._mood === "out";
        this.place(this._body.x, this._body.y);
        this.transform.setLocalRotation(0, this.yaw, out ? 180 : 0);
        const tall = this.squash, body = this.needPart("Body").transform;
        body.setLocalPosition(0, out ? this._body.h : 0, 0);
        body.setLocalScale(1 / Math.sqrt(tall), tall, 1);
    }

    /** It faces the way it walks, turned a little to the camera. */
    protected get yaw(): number {
        return this._direction * 55;
    }

    /** How tall it is drawn: 1 is as it is. */
    protected get squash(): number {
        return 1;
    }
}
