import { SceneEntity } from "omega-game-engine";
import { Spawner } from "../core/Spawner";
import { Hero } from "../hero/Hero";
import { Actor } from "../level/Actor";
import { Gate } from "../level/Gate";
import { BOSS, bossContact, BossPattern, BossState, makeBoss, stepBoss, wakeBoss } from "../rules/bosses/boss";
import { POINTS } from "../rules/points";

/** The fight starts when the hero is this far past the entrance. */
const WAKE_AFTER = 2.5;
/** The most shots there can be at once. */
const SHOTS = 6;

/**
 * The boss at the end of a world. It waits until the hero is in the arena;
 * then the entrance shuts, and the way on opens when it is beaten. What it
 * does is a pattern of `rules/bosses`.
 */
export abstract class Boss extends Actor {
    override readonly _order = 60;
    title = "";
    /** What it shoots: a model with nothing but looks. */
    shotPrefab = "";

    protected abstract readonly _pattern: BossPattern;
    _state: BossState = undefined as unknown as BossState;
    private readonly _shots: SceneEntity[] = [];

    /** The fight is on. */
    get fighting(): boolean {
        return !!this._state && !["idle", "down", "gone"].includes(this._state.mood);
    }

    /** The columns between the gates. */
    get arena(): { left: number; right: number } {
        const gates = this.level.actors(Gate).map((gate) => gate.left);
        return { left: Math.min(...gates), right: Math.max(...gates) + 1 };
    }

    protected override onReady(): void {
        if (this.shotPrefab) void this.makeShots(new Spawner(this.scene));
    }

    private async makeShots(spawner: Spawner): Promise<void> {
        for (let i = 0; i < SHOTS; i++) {
            const shot = await spawner.spawn(this.shotPrefab, { name: `Shot ${i + 1}` });
            this.setShown(false, shot);
            this._shots.push(shot);
        }
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._state = makeBoss(this._pattern, this._home.x, this._home.y);
    }

    override step(dt: number): void {
        const hero = this.need(Hero), boss = this._state, b = boss.body;
        if (boss.mood === "idle" && hero._body.x > this.arena.left + WAKE_AFTER) this.start();
        for (const deed of stepBoss(boss, this._pattern, hero._body, this.level._grid, dt)) this.level.announce(deed, b.x, b.y);
        this._present = boss.mood !== "gone";
        const before = hero._feetBefore;
        const contact = bossContact(boss, this._pattern, hero._body, before, hero._power._star > 0);
        if (contact === "hurt") return hero.hurt();
        if (!contact) return;
        if (before >= b.y + b.h / 2) hero.bounceOff(b.y + b.h, BOSS.bounce, BOSS.bounceHeld);
        if (contact === "bounce") return;
        hero._score.add(POINTS.bossHit + (contact === "down" ? POINTS.bossDown : 0));
        this.level.announce(contact === "down" ? "bossDown" : "bossHit", b.x, b.y + b.h);
        if (contact === "down") for (const gate of this.level.actors(Gate)) gate.open();
    }

    private start(): void {
        for (const gate of this.level.actors(Gate)) if (gate.entrance) gate.close();
        wakeBoss(this._state, this._pattern);
        this.level.announce("gate", this._state.body.x, this._state.body.y);
    }

    override get span(): { left: number; right: number } {
        return { left: this._state.body.x - 2, right: this._state.body.x + 2 };
    }

    override present(inView: boolean): void {
        const flashes = this._state.hurt > 0 && Math.floor(this._state.hurt / 0.08) % 2 === 0;
        super.present(inView && !flashes);
    }

    override refresh(_dt: number): void {
        const { body: b, mood } = this._state, down = mood === "down";
        this.place(b.x, b.y + (down ? b.h : 0));
        this.transform.setLocalRotation(0, this.yaw, down ? 180 : this.roll);
        const tall = this.squash;
        this.needPart("Body").transform.setLocalScale(1 / Math.sqrt(tall), tall, 1);
        this._shots.forEach((shot, i) => this.drawShot(shot, i));
    }

    private drawShot(entity: SceneEntity, index: number): void {
        const shot = this._state.shots[index];
        if (entity.show !== !!shot) this.setShown(!!shot, entity);
        if (!shot) return;
        entity.transform.setLocalPosition(shot.body.x, shot.body.y + shot.body.h / 2, 0);
        entity.transform.setLocalRotation(shot.time * this.shotTurn, 0, 0);
    }

    protected get yaw(): number {
        return this._state.facing * 40;
    }

    protected get roll(): number {
        return 0;
    }

    protected get shotTurn(): number {
        return 0;
    }

    protected get squash(): number {
        return 1;
    }
}
