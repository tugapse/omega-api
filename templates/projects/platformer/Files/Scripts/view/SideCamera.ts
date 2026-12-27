import { Camera, CanvasViewport, ClassMetadata, ClassType, range } from "omega-game-engine";
import { Boss } from "../enemies/Boss";
import { Hero } from "../hero/Hero";
import { Actor } from "../level/Actor";
import { LevelEvent, LevelEventType } from "../level/LevelEvent";
import { Followed, followHero, makeView, SideView, VIEW_TUNING } from "../rules/sideView";

/** How much each event shakes the picture, in metres. */
const SHAKES: Partial<Record<LevelEventType, number>> = {
    break: 0.12, die: 0.25, gate: 0.2, bossHit: 0.3, bossDown: 0.6, thud: 0.3,
};

/** The camera beside the level. It goes on the camera, and tells the level what is in view. */
export class SideCamera extends Actor {
    static metadata: ClassMetadata = {
        name: "SideCamera", type: ClassType.EntityBehaviour, path: "Platformer/View",
        description: "Follows the hero from the side, without going back.",
    };

    override readonly _order = 100;
    /** How far it is from where the hero runs, and how much higher than where it looks. */
    @range(5, 40, 0.5)
    distance = 15;
    @range(0, 10, 0.1)
    rise = 1.6;
    /** How much the picture shakes: 1 is as made. */
    @range(0, 2, 0.1)
    shake = 1;
    /** The share of the picture's height that the HUD takes at the top. */
    hudShare = 0.12;

    /** It looks this much lower, to leave room for the buttons on screen. */
    _touchShift = 0;
    private _sight: SideView = makeView(0, 0, 10);
    private _wobble = 0;
    private _time = 0;

    protected override onReady(): void {
        this.own(this.level._happened.on((event) => this.react(event)));
    }

    private react({ type }: LevelEvent): void {
        this._wobble = Math.max(this._wobble, (SHAKES[type] ?? 0) * this.shake);
    }

    private get halfHeight(): number {
        const fov = this.parent instanceof Camera ? this.parent.fieldOfView : 40;
        return Math.tan(fov * Math.PI / 360) * this.distance;
    }

    private get halfWidth(): number {
        const { rendererWidth: w, rendererHeight: h } = CanvasViewport;
        return this.halfHeight * (w > 0 && h > 0 ? w / h : 16 / 9);
    }

    override reset(_fresh: boolean): void {
        const b = this.need(Hero)._body;
        this._sight = makeView(b.x, b.y, this.halfWidth);
        this._wobble = 0;
        this.report();
    }

    override step(dt: number): void {
        const hero = this.need(Hero), boss = this.level.actors(Boss)[0], fight = !!boss?.fighting;
        this.follow(hero, hero._body, fight || (hero._riding?.dx ?? 0) < 0, dt);
        if (fight) this.stayIn(boss.arena, this.halfWidth);
        this.report();
    }

    private follow(hero: Hero, at: Followed, back: boolean, dt: number): void {
        const topRoom = this.halfHeight * (1 - 2 * this.hudShare) - this._touchShift - 0.3;
        followHero(this._sight, at, {
            halfWidth: this.halfWidth, levelWidth: this.level._grid.width, floorY: hero.startHeight + VIEW_TUNING.above, topRoom,
            heroHeight: hero._body.h, back,
        }, dt);
    }

    /** At the flag the level has stopped, but the hero comes down the pole and waves: the camera goes with them. */
    private followToTheEnd(dt: number): void {
        const hero = this.need(Hero);
        if (hero._mood !== "slide" && hero._mood !== "won") return;
        const { x, y } = hero._body;
        // As if on the ground all the way: in the air it would wait.
        this.follow(hero, { x, y, vx: 0, onGround: true }, false, dt);
        this.report();
    }

    /** In a boss's arena it may go back and forth, but not out. */
    private stayIn({ left, right }: { left: number; right: number }, halfWidth: number): void {
        const low = left + halfWidth, high = Math.max(low, right + 0.5 - halfWidth);
        this._sight.x = Math.min(high, Math.max(low, this._sight.x));
        this._sight.minX = Math.min(this._sight.minX, this._sight.x);
    }

    private report(): void {
        const halfWidth = this.halfWidth, view = this.level._view;
        Object.assign(view, { left: this._sight.x - halfWidth, right: this._sight.x + halfWidth, halfWidth });
    }

    override present(): void {
        /* a camera is not seen */
    }

    override refresh(dt: number): void {
        if (dt > 0) this.followToTheEnd(dt);
        this._time += dt;
        this._wobble *= Math.exp(-dt * 7);
        const x = this._sight.x + this._wobble * Math.sin(this._time * 61);
        const y = this._sight.y - this._touchShift + this._wobble * Math.sin(this._time * 47 + 1.3) * 0.7;
        this.transform.setLocalPosition(x, y + this.rise, this.distance);
        this.transform.lookAt([x, y, 0]);
    }
}
