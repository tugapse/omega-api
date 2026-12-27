import { ClassMetadata, ClassType, header, ParticleSystemBehaviour, range, ScriptBehaviour, tooltip } from "omega-game-engine";
import { Vec3 } from "../core/Vec";
import { LevelGame, LevelStage } from "../flow/LevelGame";
import { Hero } from "../hero/Hero";
import { Spark } from "../hero/Spark";
import { Level } from "../level/Level";
import { LevelEvent } from "../level/LevelEvent";
import { Effect, EFFECTS, EffectName } from "./effectTable";

/** Effects are in front of the blocks, and behind nobody. */
const DEPTH = 0.45;
/** What trails behind the hero is behind them. */
const BEHIND = -0.1;
/** How far behind the flag the fireworks go up, in metres. */
const FIREWORKS_DEPTH = -9;

/**
 * Shows particles when something happens in the level. Each effect is a
 * particle system in an entity under this one, found by its name: change how
 * it looks there, in the inspector. This script only decides when, where and
 * how many (see `effectTable.ts`).
 */
export class LevelEffects extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelEffects", type: ClassType.EntityBehaviour, path: "Platformer/View",
        description: "Shows the particles under this entity for what happens in the level.",
    };

    @header("How many particles")
    @tooltip("Times what each event throws: 0 for none.")
    @range(0, 3, 0.1)
    amount = 1;

    @header("Behind the hero")
    @tooltip("The hero throws up dust when they run faster than this.")
    @range(0, 20, 0.5)
    dustSpeed = 7.5;

    @tooltip("Metres from one puff to the next.")
    @range(0.1, 3, 0.1)
    dustEvery = 0.7;

    @tooltip("Sparkles a second with the star.")
    @range(0, 100, 5)
    starRate = 45;

    @tooltip("Embers a second behind each spark.")
    @range(0, 100, 5)
    sparkRate = 40;

    private readonly _systems = new Map<EffectName, ParticleSystemBehaviour>();
    /** The systems that stopped with the game, to go on with it. */
    private _paused: ParticleSystemBehaviour[] = [];
    private _run = 0;
    private _owedStars = 0;
    private _owedEmbers = 0;

    protected override onReady(): void {
        this.own(this.need(Level)._happened.on((event) => this.react(event)));
        this.own(this.need(LevelGame)._changed.on((stage) => this.follow(stage)));
    }

    private react({ type, x, y }: LevelEvent): void {
        for (const effect of EFFECTS[type] ?? []) this.show(effect, x, y);
        if (type === "clear" || type === "bossDown") this.showFireworks(x, y);
    }

    private show({ name, count, lift = 0, tint, push }: Effect, x: number, y: number): void {
        // A ring is one shape, not many bits.
        const many = name === "Ring" ? count : Math.round(count * this.amount);
        if (many > 0) this.system(name).emit(many, { origin: [x, y + lift, DEPTH], ...(tint && { tint }), ...(push && { push }) });
    }

    private showFireworks(x: number, y: number): void {
        const fireworks = this.system("Fireworks");
        fireworks.transform.setLocalPosition(x, y, FIREWORKS_DEPTH);
        fireworks.restart();
        fireworks.play();
    }

    // --- The pause ---

    private follow(stage: LevelStage): void {
        if (stage === "pause") {
            this._paused = this.all.filter((system) => system.isPlaying && system.isAlive);
            for (const system of this._paused) system.pause();
        } else {
            for (const system of this._paused) system.play();
            this._paused = [];
        }
    }

    // --- What goes on while the hero moves ---

    override update(dt: number): void {
        const hero = this.need(Hero);
        if (this.need(LevelGame).stage !== "play" || hero._mood !== "play") return;
        this.leaveDust(hero, dt);
        if (hero._power._star > 0) this.leaveStars(hero, dt);
        this.leaveEmbers(dt);
    }

    private leaveDust(hero: Hero, dt: number): void {
        const b = hero._body;
        if (!b.onGround || Math.abs(b.vx) < this.dustSpeed) return;
        this._run += Math.abs(b.vx) * dt;
        if (this._run < this.dustEvery) return;
        this._run = 0;
        this.trail("Dust", 1, [b.x - Math.sign(b.vx) * 0.3, b.y + 0.05, BEHIND], [-b.vx * 0.15, 0.4, 0]);
    }

    private leaveStars(hero: Hero, dt: number): void {
        const b = hero._body, count = this.owe("_owedStars", this.starRate * dt);
        this.trail("Gold", count, [b.x, b.y + b.h / 2, BEHIND], [-b.vx * 0.2, 0.5, 0]);
    }

    private leaveEmbers(dt: number): void {
        const flying = this.need(Level).actors(Spark).filter((spark) => !spark.free);
        if (!flying.length) return;
        const count = this.owe("_owedEmbers", this.sparkRate * dt);
        for (const spark of flying) this.trail("Embers", count, [...spark.middle, 0.2], [0, 0.5, 0]);
    }

    /** Whole particles only: what is left over waits for the next frame. */
    private owe(what: "_owedStars" | "_owedEmbers", count: number): number {
        const total = this[what] + count, whole = Math.floor(total);
        this[what] = total - whole;
        return whole;
    }

    private trail(name: EffectName, count: number, origin: Vec3, push: Vec3): void {
        if (count > 0) this.system(name).emit(count, { origin, push });
    }

    // --- The particle systems ---

    private system(name: EffectName): ParticleSystemBehaviour {
        const known = this._systems.get(name) ?? this.parent.findChild(name)?.getBehaviour(ParticleSystemBehaviour);
        if (!known) throw new Error(`LevelEffects needs a particle system in an entity called "${name}" under it.`);
        this._systems.set(name, known);
        return known;
    }

    private get all(): ParticleSystemBehaviour[] {
        return this.parent.tree().flatMap((entity) => entity.getBehaviours(ParticleSystemBehaviour));
    }
}
