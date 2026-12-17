import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Enemy } from "./Enemy";

/** A little drone that hangs in the air, up and down. Its wings are "Wing left" and "Wing right". */
export class Buzzer extends Enemy {
    static metadata: ClassMetadata = {
        name: "Buzzer", type: ClassType.EntityBehaviour, path: "Platformer/Enemies",
        description: "Flies up and down where it is, facing the hero.",
    };

    /** How far it goes up and down, and how many seconds that takes. */
    bob = new NumberRange(1.5, 0, 6, 0.1);
    period = new NumberRange(2.6, 0.5, 10, 0.1);
    protected readonly _size = { w: 0.8, h: 0.7 };

    constructor() {
        super("Buzzer");
    }

    protected act(_dt: number): void {
        const b = this._body;
        b.y = this._home.y + 1 + Math.sin(this._time / this.period.value * Math.PI * 2) * this.bob.value;
        this._direction = this.need(Hero)._body.x < b.x ? -1 : 1;
    }

    protected stomped(hero: Hero): void {
        hero._score.addToChain();
        this.level.announce("stomp", this._body.x, this._body.y + this._body.h);
        this.knockOut(this._direction);
    }

    override refresh(dt: number): void {
        super.refresh(dt);
        const flap = Math.sin(this._time * 50) * 35;
        this.needPart("Wing left").transform.setLocalRotation(0, 0, flap);
        this.needPart("Wing right").transform.setLocalRotation(0, 0, -flap);
    }
}
