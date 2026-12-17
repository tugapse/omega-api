import { Coin } from "../items/Coin";
import { Enemy } from "../enemies/Enemy";
import type { Hero } from "../hero/Hero";
import { Actor } from "./Actor";

const HOP = { time: 0.18, height: 0.3 };

/** A block of one metre that does something when the hero hits it from below. The entity is at its middle. */
export abstract class HitBlock extends Actor {
    override readonly _order: number = 1;
    private _hop = 0;

    protected get column(): number {
        return Math.floor(this._home.x);
    }

    protected get row(): number {
        return Math.floor(this._home.y);
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._hop = 0;
        this.level.setBlock(this.column, this.row, this);
    }

    /** The hero's head hit it. */
    hit(hero: Hero): void {
        this._hop = HOP.time;
        this.level.announce("bump", this._home.x, this._home.y);
        this.onHit(hero);
        for (const enemy of this.level.actors(Enemy)) enemy.shakenOff(this.column, this.row + 1);
        for (const coin of this.level.actors(Coin)) coin.shakenOff(this.column, this.row + 1);
    }

    protected abstract onHit(hero: Hero): void;

    override refresh(dt: number): void {
        this._hop = Math.max(0, this._hop - dt);
        this.place(this._home.x, this._home.y + Math.sin((this._hop / HOP.time) * Math.PI) * HOP.height);
    }
}
