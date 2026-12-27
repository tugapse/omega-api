import { ClassMetadata, ClassType } from "omega-game-engine";
import { Enemy } from "../enemies/Enemy";
import { Actor } from "../level/Actor";
import { makeBody, moveBody, overlap } from "../rules/body";
import { POINTS } from "../rules/points";
import { Hero } from "./Hero";

const SPARK = { size: 0.3, speed: 12, bounce: 7, gravity: 50, maxFall: 20, life: 2.5, turn: 720 };

/** A spark that bounces along the ground and knocks out the first enemy it meets. */
export class Spark extends Actor {
    static metadata: ClassMetadata = {
        name: "Spark", type: ClassType.EntityBehaviour, path: "Platformer/Hero",
        description: "What the hero shoots with the thruster.",
    };

    override readonly _order = 40;
    private _body = makeBody(0, 0, SPARK.size, SPARK.size);
    private _direction = 1;
    private _time = 0;

    get free(): boolean {
        return !this._present;
    }

    /** Its middle, in the level. */
    get middle(): [number, number] {
        return [this._body.x, this._body.y + SPARK.size / 2];
    }

    override reset(_fresh: boolean): void {
        this._present = false;
    }

    shoot(x: number, y: number, direction: number): void {
        this._body = { ...makeBody(x, y, SPARK.size, SPARK.size), vy: -2 };
        this._direction = direction;
        this._time = 0;
        this._present = true;
    }

    override step(dt: number): void {
        if (!this._present) return;
        const b = this._body;
        this._time += dt;
        b.vx = this._direction * SPARK.speed;
        b.vy = Math.max(-SPARK.maxFall, b.vy - SPARK.gravity * dt);
        const contacts = moveBody(this.level._grid, b, dt);
        if (contacts.landed) b.vy = SPARK.bounce;
        const hitWall = contacts.wallLeft || contacts.wallRight;
        if (hitWall) this.level.announce("fizzle", b.x, b.y);
        if (hitWall || this._time > SPARK.life || b.y < -2 || b.x > this.level._view.right + 1) this._present = false;
        const enemy = this._present && this.level.actors(Enemy).find((e) => e.inPlay && overlap(b, e._body));
        if (!enemy) return;
        this._present = false;
        this.need(Hero)._score.add(POINTS.spark);
        enemy.knockOut(this._direction);
    }

    override get span(): { left: number; right: number } {
        return { left: this._body.x, right: this._body.x };
    }

    override refresh(_dt: number): void {
        this.place(this._body.x, this._body.y + SPARK.size / 2, 0.2);
        this.transform.setLocalRotation(0, 0, this._time * SPARK.turn * -this._direction);
    }
}
