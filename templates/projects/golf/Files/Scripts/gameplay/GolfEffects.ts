import { ClassMetadata, ClassType, header, ParticleEmitOptions, ParticleSystemBehaviour, range, ScriptBehaviour, tooltip } from "omega-game-engine";
import { Vec, Vec3 } from "../core/Vec";
import type { BallState } from "../rules/ballFlight";
import type { Surface } from "../rules/surfaces";
import { GolfBall } from "./GolfBall";
import { GolfGame } from "./GolfGame";

/** The particle system for what flies up from each surface. */
const GROUND_EFFECTS: Partial<Record<Surface, string>> = { tee: "Grass", fairway: "Grass", rough: "Grass", green: "Grass", sand: "Sand" };

/** Each colour of the confetti: red, green and blue. */
const CONFETTI_COLORS: Vec3[] = [[1, 0.25, 0.2], [1, 0.75, 0.15], [0.2, 0.8, 0.45], [0.2, 0.55, 1], [0.8, 0.35, 1]];

/** How far behind the flag the fireworks go up, in metres. */
const FIREWORKS_DISTANCE = 22;

/** `Outcome.joy` of a hole in one. */
const HOLE_IN_ONE = 4;

/**
 * Shows particles when something happens on the course.
 *
 * Each effect is a particle system in an entity under this one, found by its
 * name. Change how it looks there, in the inspector: this script only decides
 * when, where and how many.
 */
export class GolfEffects extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfEffects", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Shows the particles under this entity for the shots, the ball and the results.",
    };

    @header("How many particles")
    @tooltip("Grass or sand from a shot at full power.")
    @range(0, 200, 1)
    strikeCount = 60;

    @tooltip("Grass or sand from a ball that lands fast.")
    @range(0, 200, 1)
    landingCount = 30;

    @range(0, 200, 1)
    splashCount = 70;

    @range(0, 100, 1)
    leavesCount = 16;

    @range(0, 100, 1)
    barkCount = 14;

    @range(0, 300, 5)
    confettiCount = 120;

    private _game!: GolfGame;
    private _ball!: GolfBall;
    private _shotPower = 0;
    /** The systems that stopped with the game, to go on with it. */
    private _pausedSystems: ParticleSystemBehaviour[] = [];

    protected override onStart(): void {
        const game = this._game = this.need(GolfGame);
        const ball = this._ball = this.need(GolfBall);

        this.own(game.onHit.on(({ power }) => { this._shotPower = power; }));
        this.own(game.onStage.on((stage) => { if (stage === "flight") this.showStrike(); }));
        this.own(game.onResult.on(({ joy }) => { if (joy === HOLE_IN_ONE) this.showFireworks(); }));
        this.own(game.onPaused.on((paused) => { if (paused) this.pauseAll(); else this.resumeAll(); }));

        this.own(ball.onLand.on(({ surface, speed }) => this.showLanding(surface, speed)));
        this.own(ball.onLeaves.on(() => this.emit("Leaves", this.leavesCount, { origin: this.ballPosition })));
        this.own(ball.onTrunk.on(() => this.emit("Bark", this.barkCount, { origin: this.ballPosition })));
        this.own(ball.onStopped.on((state) => this.showStop(state)));
    }

    // --- The ground ---

    /** The club throws up what the ball was on, the way the ball goes. */
    private showStrike(): void {
        if (this._game.stance.club === "putter") return;
        const [x, , z] = this.ballPosition;
        const surface = this._game.target.field.ground.surface(x, z);
        const [forwardX, , forwardZ] = this.ballDirection;
        const speed = 1 + 2.5 * this._shotPower;
        this.emitGround(surface, this.strikeCount * this._shotPower, [forwardX * speed, 0.4 * speed, forwardZ * speed]);
    }

    /** The faster it lands, the more flies up. Sand stops the ball, but always flies. */
    private showLanding(surface: Surface, speed: number): void {
        const share = surface === "sand" ? 1 : Math.min(1, speed / 12);
        this.emitGround(surface, this.landingCount * share, [0, 0, 0]);
    }

    private emitGround(surface: Surface, count: number, push: Vec3): void {
        const effect = GROUND_EFFECTS[surface];
        if (effect) this.emit(effect, count, { origin: this.ballPosition, push });
    }

    // --- The end of a shot ---

    private showStop({ phase }: BallState): void {
        if (phase === "water") this.showSplash();
        if (phase === "holed") this.showConfetti();
    }

    /** The ball is already at the bottom: the splash goes on the surface above it. */
    private showSplash(): void {
        const [x, y, z] = this.ballPosition;
        const level = this._game.parts.hole.waterLevel({ x, z }) ?? y;
        this.emit("Splash", this.splashCount, { origin: [x, level, z] });
        this.emit("Ripples", 3, { origin: [x, level + 0.02, z] });
    }

    private showConfetti(): void {
        const countPerColor = this.confettiCount / CONFETTI_COLORS.length;
        for (const color of CONFETTI_COLORS) this.emit("Confetti", countPerColor, { origin: this.cupPosition, tint: color });
    }

    private showFireworks(): void {
        const fireworks = this.effect("Fireworks");
        const { aim } = this._game.stance;
        const [x, y, z] = this.cupPosition;
        fireworks.transform.setLocalPosition(x + Math.sin(aim) * FIREWORKS_DISTANCE, y, z - Math.cos(aim) * FIREWORKS_DISTANCE);
        fireworks.restart();
        fireworks.play();
    }

    // --- The pause ---

    private pauseAll(): void {
        this._pausedSystems = this.findAllEffects().filter((system) => system.isPlaying && system.isAlive);
        for (const system of this._pausedSystems) system.pause();
    }

    private resumeAll(): void {
        for (const system of this._pausedSystems) system.play();
        this._pausedSystems = [];
    }

    // --- Where things are ---

    private get ballPosition(): Vec3 {
        return Vec.of(this._ball.state.pos);
    }

    /** Which way the ball goes, one metre long. */
    private get ballDirection(): Vec3 {
        const { vel } = this._ball.state;
        return Vec.scale(vel, 1 / (Vec.length(vel) || 1));
    }

    private get cupPosition(): Vec3 {
        const { cup, ground } = this._game.target.field;
        return [cup.x, ground.height(cup.x, cup.z), cup.z];
    }

    // --- The particle systems ---

    private emit(name: string, count: number, options: ParticleEmitOptions): void {
        this.effect(name).emit(Math.round(count), options);
    }

    private effect(name: string): ParticleSystemBehaviour {
        const system = this.parent.findChild(name)?.getBehaviour(ParticleSystemBehaviour);
        if (!system) throw new Error(`GolfEffects needs a particle system in an entity called "${name}" under it.`);
        return system;
    }

    private findAllEffects(): ParticleSystemBehaviour[] {
        return this.parent.tree().flatMap((entity) => entity.getBehaviours(ParticleSystemBehaviour));
    }
}
