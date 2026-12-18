import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { overlap } from "../rules/body";
import { POINTS } from "../rules/points";
import { Enemy } from "./Enemy";

/** A shell just kicked cannot hurt the hero for this long. */
const GRACE = 0.25;
const SHELL_HEIGHT = 0.6;

/**
 * A beetle. A stomp sends it into its shell, and the shell can be kicked: it
 * slides along and knocks out what it meets, the hero too. What hides in the
 * shell is in the part called "Outside".
 */
export class Beetle extends Enemy {
    static metadata: ClassMetadata = {
        name: "Beetle", type: ClassType.EntityBehaviour, path: "Platformer/Enemies",
        description: "Hides in its shell when stomped. The shell can be kicked into other enemies.",
    };

    slideSpeed = new NumberRange(11, 2, 25, 0.5);
    protected readonly _size = { w: 0.8, h: 0.9 };
    private _shell: "none" | "still" | "sliding" = "none";
    private _grace = 0;

    constructor() {
        super("Beetle");
        this.speed.value = 1.6;
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._grace = 0;
        this.setShell("none");
    }

    protected act(dt: number): void {
        this._grace = Math.max(0, this._grace - dt);
        this.walk(this._shell === "none" ? this.speed.value : this._shell === "still" ? 0 : this.slideSpeed.value, dt);
        if (this._shell === "sliding") this.sweep();
    }

    /** A sliding shell knocks out the enemies it meets. */
    private sweep(): void {
        for (const other of this.level.actors(Enemy)) {
            if (other === this || !other.inPlay || !overlap(this._body, other._body)) continue;
            this.need(Hero)._score.addToChain();
            other.knockOut(this._direction);
        }
    }

    protected stomped(hero: Hero): void {
        if (this._shell === "still") return this.kick(hero, hero._body.x < this._body.x ? 1 : -1);
        this.setShell("still");
        hero._score.addToChain();
        this.level.announce("stomp", this._body.x, this._body.y + this._body.h);
    }

    protected override touched(hero: Hero, away: number): void {
        if (this._shell === "still") this.kick(hero, away);
        else if (this._grace === 0) hero.hurt();
    }

    private kick(hero: Hero, direction: number): void {
        this.setShell("sliding");
        this._direction = direction;
        this._grace = GRACE;
        hero._score.add(POINTS.kick);
        this.level.announce("kick", this._body.x, this._body.y);
    }

    private setShell(shell: "none" | "still" | "sliding"): void {
        this._shell = shell;
        this._body.h = shell === "none" ? this._size.h : SHELL_HEIGHT;
        this.onShown(this.shown);
    }

    protected override onShown(shown: boolean): void {
        this.setShown(shown);
        this.setShown(shown && this._shell === "none", this.needPart("Outside"));
    }

    protected override get yaw(): number {
        return this._shell === "sliding" ? this._time * 900 : super.yaw;
    }
}
