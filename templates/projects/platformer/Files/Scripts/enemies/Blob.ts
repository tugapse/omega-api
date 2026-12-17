import { ClassMetadata, ClassType } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Enemy } from "./Enemy";

/** Seconds a flattened blob stays. */
const FLAT_TIME = 0.5;

/** A slime that walks until it meets a wall. A stomp flattens it. */
export class Blob extends Enemy {
    static metadata: ClassMetadata = {
        name: "Blob", type: ClassType.EntityBehaviour, path: "Platformer/Enemies",
        description: "Walks until it meets a wall. One stomp flattens it.",
    };

    protected readonly _size = { w: 0.8, h: 0.75 };
    private _flat = 0;

    constructor() {
        super("Blob");
    }

    override get inPlay(): boolean {
        return super.inPlay && this._flat === 0;
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._flat = 0;
    }

    protected act(dt: number): void {
        if (this._flat === 0) {
            this.walk(this.speed.value, dt);
            return;
        }
        this._flat += dt;
        if (this._flat > FLAT_TIME) this._present = false;
    }

    protected stomped(hero: Hero): void {
        this._flat = Number.MIN_VALUE;
        hero._score.addToChain();
        this.level.announce("stomp", this._body.x, this._body.y + this._body.h);
    }

    protected override get squash(): number {
        return this._flat > 0 ? 0.25 : 1 + Math.sin(this._time * 14) * 0.06;
    }
}
