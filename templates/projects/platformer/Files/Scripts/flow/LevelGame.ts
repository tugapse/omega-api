import { ClassMetadata, ClassType, Scenes } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { Hero } from "../hero/Hero";
import { HeroLook } from "../hero/HeroLook";
import { Score } from "../hero/Score";
import { GoalFlag } from "../level/GoalFlag";
import { Level } from "../level/Level";
import { levelNames, recordClear } from "../rules/progress";
import { Bursts } from "../view/Bursts";
import { loadProgress, MAP_SCENE, saveProgress } from "./saved";

/** play; pause; dead: falling out of the picture; clear: at the flag; done: the flag's banner; over: no lives left. */
export type LevelStage = "loading" | "play" | "pause" | "dead" | "clear" | "done" | "over";

/** Seconds from losing a life to the next try. */
const DEATH_TIME = 2;
const BANNER_WAIT = 1.2;

/** The run of a level: the tries, the pause, and what comes after the flag. */
export class LevelGame extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelGame", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "The run of a level: the tries, the pause and the end.",
    };

    readonly _changed = new Signal<LevelStage>();
    private _stage: LevelStage = "loading";
    private _time = 0;
    /** Seconds the hero has waved beside the flag. */
    private _waved = 0;

    constructor() {
        super("LevelGame");
    }

    get stage(): LevelStage {
        return this._stage;
    }

    /** The scene of this level, as `Scenes.load` knows it. */
    get sceneName(): string {
        return Scenes.current ?? this.scene.name;
    }

    /** The level after this one, if any. */
    get next(): string | undefined {
        const levels = levelNames(Scenes.names), at = levels.indexOf(this.sceneName);
        return at < 0 ? undefined : levels[at + 1];
    }

    protected override onReady(): void {
        this.begin(true);
    }

    /** Starts a try. `fresh`: with all the lives, from the start of the level. */
    begin(fresh: boolean): void {
        this.need(Level).restart(fresh);
        this.need(HeroLook).reset();
        this.go("play");
    }

    private go(stage: LevelStage): void {
        this._stage = stage;
        this._time = 0;
        this._changed.emit(stage);
    }

    pause(): void {
        if (this._stage === "play") this.go("pause");
    }

    resume(): void {
        if (this._stage === "pause") this.go("play");
    }

    openMap(): void {
        void this.open(MAP_SCENE);
    }

    openNext(): void {
        void this.open(this.next ?? MAP_SCENE);
    }

    private async open(scene: string): Promise<void> {
        if (Scenes.names.includes(scene)) await Scenes.load(scene);
        else this.begin(true);
    }

    protected override onUpdate(dt: number): void {
        const moving = this._stage === "pause" ? 0 : dt;
        this._time += dt;
        if (this._stage === "play") this.play(dt);
        else if (this._stage === "dead" && this._time > DEATH_TIME) this.tryAgain();
        else if (this._stage === "clear" && this.need(GoalFlag).celebrate(dt)) this.finish(dt);
        this.need(Level).refreshActors(moving);
        this.need(HeroLook).refresh(moving);
        this.need(Bursts).refresh(moving);
    }

    private play(dt: number): void {
        this.need(Level).advance(dt);
        const mood = this.need(Hero)._mood;
        if (mood === "dead") this.go("dead");
        else if (mood === "slide") this.go("clear");
    }

    private tryAgain(): void {
        if (this.need(Score).lives > 0) this.begin(false);
        else this.go("over");
    }

    private finish(dt: number): void {
        this._waved += dt;
        if (this._waved < BANNER_WAIT) return;
        this._waved = 0;
        const score = this.need(Score);
        saveProgress(recordClear(loadProgress(), this.sceneName, score._points, score._big));
        this.go("done");
    }
}
