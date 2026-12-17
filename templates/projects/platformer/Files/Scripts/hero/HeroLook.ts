import { Animator, ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Vec3 } from "../core/Vec";
import { Level } from "../level/Level";
import { LevelEvent } from "../level/LevelEvent";
import { Materials } from "../view/Materials";
import { Hero } from "./Hero";

/** The order of the Animator's clips. */
enum Clip { Idle, Run, Jump, Fall, Die, Victory }
const LOOPS = [Clip.Idle, Clip.Run, Clip.Victory];
/** The speed at which the Run clip plays at its own pace. */
const RUN_CLIP_SPEED = 6;
const SIZE_CHANGE = 0.6;
const DEATH = { wait: 0.35, speed: 13, gravity: 40 };
const TEAL: Vec3 = [0.15, 0.85, 0.75], ORANGE: Vec3 = [1, 0.5, 0.12], WHITE: Vec3 = [0.95, 0.96, 1];

/** Bit's looks: where it faces, its clip, the squash of a jump, its size and its colours. */
export class HeroLook extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "HeroLook", type: ClassType.EntityBehaviour, path: "Platformer/Hero",
        description: "Animates the hero's model: the clips, the squash, the size and the colours.",
    };

    /** How much bigger the model is with a power. */
    bigScale = new NumberRange(1.6, 1, 3, 0.05);

    private _yaw = 60;
    private _squash = 1;
    private _clip = -1;
    private _time = 0;
    /** Seconds since the size changed. */
    private _sizeTime = SIZE_CHANGE;
    private _wasBig = false;
    private _fall = { height: 0, speed: DEATH.speed, time: 0 };
    private _materials: Materials | null = null;

    constructor() {
        super("HeroLook");
    }

    protected override onReady(): void {
        this._materials = new Materials(this.family());
        this.own(this.need(Level)._happened.on((event) => this.react(event)));
    }

    /** Back to the start of a try. */
    reset(): void {
        this._fall = { height: 0, speed: this.need(Hero)._body.y < -1 ? 0 : DEATH.speed, time: 0 };
        this._sizeTime = SIZE_CHANGE;
        this._wasBig = false;
    }

    private react(event: LevelEvent): void {
        if (event.type === "jump") this._squash = 1.25;
        else if (event.type === "land") this._squash = 0.75;
        else if (event.type === "stomp" || event.type === "kick") this._squash = 1.2;
        else if (event.type === "grow" || event.type === "shrink") this._sizeTime = 0;
    }

    /** Called once per frame by the game, with 0 while it is paused. */
    refresh(dt: number): void {
        const hero = this.need(Hero), b = hero._body;
        this._time += dt;
        if (hero._mood === "dead") this.fallOut(dt, b.y);
        this._yaw += (this.facing(hero) - this._yaw) * (1 - Math.exp(-dt * 14));
        this._squash += (1 - this._squash) * (1 - Math.exp(-dt * 10));
        const size = this.size(hero, dt), wide = size / Math.sqrt(this._squash);
        hero.moveTo(b.x, b.y + this._fall.height);
        this.transform.setLocalRotation(0, this._yaw, 0);
        this.transform.setLocalScale(wide, size * this._squash, wide);
        this.animate(hero, dt);
        this.paint(hero);
        const { _hurt: hurt } = hero._power;
        const blinks = hero._mood === "play" && hurt > 0 && Math.floor(hurt / 0.07) % 2 === 0;
        const shown = !blinks && b.y + this._fall.height > -4;
        if (shown !== this.parent.show) this.setShown(shown);
    }

    private facing(hero: Hero): number {
        if (hero._mood === "dead") return 0;
        if (hero._mood === "slide") return 90;
        return hero._mood === "won" ? 20 : hero._motion.facing * 60;
    }

    /** A hop up, then down out of the picture. */
    private fallOut(dt: number, y: number): void {
        const fall = this._fall;
        if (fall.time === 0 && y < -1) fall.speed = 0;
        fall.time += dt;
        if (fall.time < DEATH.wait) return;
        fall.speed -= DEATH.gravity * dt;
        fall.height += fall.speed * dt;
    }

    /** Growing or shrinking flickers between both sizes for a moment. */
    private size(hero: Hero, dt: number): number {
        const big = hero._power.isBig && hero._body.h > 1;
        this._sizeTime += dt;
        const changing = this._sizeTime < SIZE_CHANGE;
        if (!changing) this._wasBig = big;
        const show = changing && Math.floor(this._sizeTime / 0.1) % 2 === 0 ? this._wasBig : big;
        return show ? this.bigScale.value : 1;
    }

    private animate(hero: Hero, dt: number): void {
        const animator = this.family().map((e) => e.getBehaviour(Animator)).find(Boolean);
        if (!animator?.clipList.length) return;
        const b = hero._body, speed = Math.abs(b.vx);
        let clip = Clip.Idle;
        if (hero._mood === "dead") clip = Clip.Die;
        else if (hero._mood === "slide") clip = Clip.Jump;
        else if (hero._mood === "won") clip = Clip.Victory;
        else if (!b.onGround) clip = b.vy > 0 ? Clip.Jump : Clip.Fall;
        else if (speed > 0.3) clip = Clip.Run;
        animator.speed = dt === 0 ? 0 : clip === Clip.Run ? Math.max(0.6, speed / RUN_CLIP_SPEED) : 1;
        if (clip === this._clip) return;
        const loop = LOOPS.includes(clip);
        if (this._clip < 0) animator.play(clip, { loop });
        else animator.crossFade(clip, 0.12, { loop });
        this._clip = clip;
    }

    /** The band is orange with the sparks, and the star runs the shell through the colours. */
    private paint(hero: Hero): void {
        const { _power: power, _star: star } = hero._power;
        this._materials?.tint("Band", power === "spark" ? ORANGE : TEAL);
        const hue = this._time * (star < 2 ? 2 : 5);
        const wave = (offset: number) => 0.55 + 0.45 * Math.cos(2 * Math.PI * (hue + offset));
        this._materials?.tint("Shell", star > 0 ? [wave(0), wave(1 / 3), wave(2 / 3)] : WHITE);
    }
}
