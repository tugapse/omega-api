import { ClassMetadata, ClassType, hidden, PhysicsWorld, range, Scenes, SceneEntity, ScriptBehaviour, Signal, tooltip } from "omega-game-engine";

/** play; pause; won: at the flag; lost: no hearts left. */
export type LevelStage = "play" | "pause" | "won" | "lost";

/** What can happen in a level. The sounds have the same names. */
export type LevelEvent = "coin" | "bigCoin" | "heart" | "block" | "bump" | "spring" | "stomp" | "hurt" | "checkpoint" | "won" | "lost";

/**
 * The state of one level: its stage, the hearts and what was picked up. The
 * things of the level change it; the interface, the sounds and the particles
 * listen to its signals.
 */
export class Level extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Level", type: ClassType.EntityBehaviour, path: "Starter/Level",
        description: "The state of this level: the hearts, the coins, the pause and the end.",
    };

    title = "Green Meadow";

    @tooltip("The name of the scene that comes after this one. Empty after the last level.")
    nextScene = "";

    @range(1, 5, 1)
    maxHearts = 3;

    @hidden readonly onStage = new Signal<LevelStage>();
    /** Something happened, and to which entity. */
    @hidden readonly onEvent = new Signal<{ type: LevelEvent; entity: SceneEntity }>();

    private _stage: LevelStage = "play";
    private _hearts = 3;
    private _coins = 0;
    private _bigCoins = 0;

    get stage(): LevelStage { return this._stage; }
    get playing(): boolean { return this._stage === "play"; }
    get hearts(): number { return this._hearts; }
    get coins(): number { return this._coins; }
    get bigCoins(): number { return this._bigCoins; }

    protected override onStart(): void {
        this._hearts = this.maxHearts;
    }

    /** Tells everyone that something happened. */
    report(type: LevelEvent, entity: SceneEntity): void {
        this.onEvent.emit({ type, entity });
    }

    addCoin(entity: SceneEntity): void {
        this._coins++;
        this.report("coin", entity);
    }

    addBigCoin(entity: SceneEntity): void {
        this._bigCoins++;
        this.report("bigCoin", entity);
    }

    addHeart(entity: SceneEntity): void {
        this._hearts = Math.min(this.maxHearts, this._hearts + 1);
        this.report("heart", entity);
    }

    /** Without hearts the level is lost. */
    loseHeart(entity: SceneEntity): void {
        this._hearts--;
        this.report(this._hearts > 0 ? "hurt" : "lost", entity);
        if (this._hearts <= 0) this.go("lost");
    }

    win(entity: SceneEntity): void {
        if (!this.playing) return;
        this.report("won", entity);
        this.go("won");
    }

    togglePause(): void {
        if (this.playing) this.go("pause");
        else if (this._stage === "pause") this.go("play");
    }

    restart(): void {
        void Scenes.load(Scenes.current ?? this.scene.name);
    }

    openNext(): void {
        if (this.nextScene) void Scenes.load(this.nextScene);
    }

    private go(stage: LevelStage): void {
        this._stage = stage;
        // The bodies stop too.
        if (PhysicsWorld.main) PhysicsWorld.main.timeScale = stage === "pause" ? 0 : 1;
        this.onStage.emit(stage);
    }
}
