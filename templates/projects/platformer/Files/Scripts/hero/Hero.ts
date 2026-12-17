import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Actor } from "../level/Actor";
import { Platform } from "../level/Platform";
import { Body, boxBlocked, someTile } from "../rules/body";
import { HERO_SIZE, HERO_TUNING, HeroMotion, HeroTuning, makeHero } from "../rules/heroMotion";
import { PlatformState, stepHeroOnPlatforms } from "../rules/platformMotion";
import { HeroControls } from "./HeroControls";
import { HeroPower } from "./HeroPower";
import { Score } from "./Score";

/** Big Bit's size. */
const BIG_SIZE = { w: 0.95, h: 1.5 };
/** Spikes hurt below this height of their tile. */
const SPIKE_HEIGHT = 0.55;

/** play; dead: lost a life; slide: coming down the flag pole; won: waving beside it. */
export type HeroMood = "play" | "dead" | "slide" | "won";

/** Bit. The entity is where the level starts, with its feet on the ground. */
export class Hero extends Actor {
    static metadata: ClassMetadata = {
        name: "Hero", type: ClassType.EntityBehaviour, path: "Platformer/Hero",
        description: "Runs and jumps through the level. The numbers are the feel of the game.",
    };

    override readonly _order = 10;
    walkSpeed = new NumberRange(HERO_TUNING.walk, 1, 15, 0.1);
    runSpeed = new NumberRange(HERO_TUNING.run, 1, 20, 0.1);
    jumpSpeed = new NumberRange(HERO_TUNING.jump, 5, 30, 0.1);
    /** How hard it falls. */
    fallGravity = new NumberRange(HERO_TUNING.gravityFall, 10, 150, 1);

    _motion: HeroMotion = makeHero(0, 0);
    _mood: HeroMood = "play";
    /** Where the feet were before this step: whoever was under them is stomped. */
    _feetBefore = 0;
    /** The platform it stands on. */
    _riding: PlatformState | null = null;
    private _tuning: HeroTuning = HERO_TUNING;
    private _platforms: Platform[] = [];

    constructor() {
        super("Hero");
    }

    get _body(): Body {
        return this._motion.body;
    }

    /** How high the level starts: the camera does not look lower. */
    get startHeight(): number {
        return this._home.y;
    }

    get _score(): Score {
        return this.need(Score);
    }

    get _power(): HeroPower {
        return this.need(HeroPower);
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        const start = this.level._checkpoint ?? this._home;
        this._motion = makeHero(start.x, start.y);
        this._mood = "play";
        this._riding = null;
        this._platforms = this.level.actors(Platform);
        this._tuning = {
            ...HERO_TUNING, walk: this.walkSpeed.value, run: this.runSpeed.value, jump: this.jumpSpeed.value, gravityFall: this.fallGravity.value,
        };
        this.need(HeroControls).clear();
        this._power.reset();
    }

    override step(dt: number): void {
        const input = this.need(HeroControls).read(), b = this._body;
        this._feetBefore = b.y;
        this._power.step(dt, input.run);
        const states = this._platforms.map((platform) => platform._state);
        const before = this._riding;
        this._riding = stepHeroOnPlatforms(this._motion, before, states, input, this.level._grid, dt, this._tuning);
        if (this._riding && this._riding !== before) this._platforms[states.indexOf(this._riding)].stoodOn();

        if (this._motion.jumped) this.level.announce("jump", b.x, b.y);
        if (this._motion.contacts.landed || (this._riding && this._riding !== before)) this.level.announce("land", b.x, b.y);
        if (b.onGround) this._score.endChain();
        const bumped = this._motion.contacts.bumped;
        if (bumped) this.level.blockAt(bumped.x, bumped.y)?.hit(this);
        this.stayInView();
        if (this.onSpikes()) this.hurt();
        if (b.y < -3) this.die();
    }

    /** The camera does not go back, so neither can the hero. */
    private stayInView(): void {
        const b = this._body, left = this.level._view.left + b.w / 2;
        if (b.x >= left) return;
        b.x = left;
        b.vx = Math.max(0, b.vx);
    }

    private onSpikes(): boolean {
        const grid = this.level._grid, b = this._body;
        return someTile(b, (x, y) => grid.at(x, y) === "spikes" && b.y < y + SPIKE_HEIGHT);
    }

    /** Something hurt the hero: a power is lost, or a life. */
    hurt(): void {
        if (this._mood === "play" && !this._power.absorb()) this.die();
    }

    die(): void {
        if (this._mood !== "play") return;
        this._mood = "dead";
        this._score.lives--;
        this.level.announce("die", this._body.x, this._body.y);
        this.level.halt();
    }

    /** Came down on this, whose top is at `top`. */
    bounceOff(top: number, speed = 10, held = 15): void {
        const b = this._body, high = this.need(HeroControls).jumping;
        b.y = Math.max(b.y, top);
        b.vy = high ? held : speed;
        this._motion.jumping = high;
    }

    /** Takes the size of its power. Returns false when there is no room to grow here. */
    resize(big: boolean): boolean {
        const size = big ? BIG_SIZE : HERO_SIZE, b = this._body;
        if (big && b.h < size.h && boxBlocked(this.level._grid, b.x, b.y, size.w, size.h)) return false;
        Object.assign(b, size);
        return true;
    }

    /** The look places the entity (see HeroLook). */
    moveTo(x: number, y: number): void {
        this.place(x, y, 0);
    }

    override present(): void {
        /* the look decides when it is seen */
    }
}
