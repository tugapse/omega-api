import { ClassMetadata, ClassType } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { flagPoints, POINTS } from "../rules/points";
import { Actor } from "./Actor";

/** How high the flag hangs, at the top of the pole and at its foot. */
const FLAG = { top: 7.3, foot: 1.2 };
const SLIDE_SPEED = 7;
const HOP = { time: 0.45, height: 1.6 };

/** The end of the level. The hero slides down the pole with the flag, hops off and waves. Its flag is called "Flag". */
export class GoalFlag extends Actor {
    static metadata: ClassMetadata = {
        name: "GoalFlag", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "Reaching it finishes the level; the higher the pole is touched, the more points.",
    };

    override readonly _order = 80;
    /** Points for how high the pole was touched. */
    _points = 0;
    private _hop = -1;
    private _from = { x: 0, y: 0 };

    constructor() {
        super("GoalFlag");
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._hop = -1;
        this.raise(1);
    }

    override step(_dt: number): void {
        const hero = this.need(Hero), b = hero._body;
        if (b.x + b.w / 2 < this._home.x - 0.5) return;
        this._points = flagPoints(Math.max(0, b.y - this._home.y));
        hero._score.add(this._points + Math.ceil(hero._score.secondsLeft) * POINTS.secondLeft);
        // Holding the pole, or beside its base when it was touched below that.
        b.x = this._home.x - (b.y >= this._home.y + 1 ? 0.06 : 0.52) - b.w / 2;
        b.vx = b.vy = 0;
        this._from = { x: b.x, y: b.y };
        hero._mood = "slide";
        this.level.announce("clear", b.x, b.y);
        this.level.halt();
    }

    /** Brings the hero and the flag down, then the hop. Returns true when it is over. */
    celebrate(dt: number): boolean {
        const hero = this.need(Hero), b = hero._body, foot = this._home.y;
        if (this._hop < 0) {
            const end = Math.min(foot + 1, this._from.y);
            b.y = Math.max(end, b.y - SLIDE_SPEED * dt);
            this.raise((b.y - foot - FLAG.foot) / (FLAG.top - FLAG.foot));
            if (b.y > end) return false;
            this._from = { x: b.x, y: b.y };
            this._hop = 0;
            this.raise(0);
        }
        if (hero._mood === "won") return true;
        this._hop = Math.min(1, this._hop + dt / HOP.time);
        b.x = this._from.x + (this._home.x + 0.6 + b.w / 2 - this._from.x) * this._hop;
        b.y = this._from.y + (foot - this._from.y) * this._hop + HOP.height * Math.sin(Math.PI * this._hop);
        if (this._hop < 1) return false;
        b.onGround = true;
        hero._mood = "won";
        return true;
    }

    private raise(share: number): void {
        const y = FLAG.foot + (FLAG.top - FLAG.foot) * Math.max(0, Math.min(1, share));
        this.needPart("Flag").transform.setLocalPosition(-0.7, y, 0);
    }
}
