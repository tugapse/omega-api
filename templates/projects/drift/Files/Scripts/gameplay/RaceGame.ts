import { ClassMetadata, ClassType, Scenes } from "omega-game-engine";
import { CarOffer } from "../cars/CarOffer";
import { GameBehaviour } from "../core/GameBehaviour";
import { Save } from "../core/Save";
import { Signal } from "../core/Signal";
import { lineupOf, showLineup } from "../flow/lineups";
import { NO_INPUT } from "../rules/car";
import { pending } from "../rules/driftScore";
import { Progress } from "../rules/Progress";
import { bestLap, held, standings } from "../rules/race";
import type { RaceResult } from "../rules/RaceResult";
import { makeRival } from "../rules/rival";
import { Session } from "../rules/Session";
import { RaceTrack } from "../track/RaceTrack";
import { DriveControls } from "./DriveControls";
import { PlayerRun } from "./PlayerRun";
import { RaceField } from "./RaceField";

/** loading: the cars are coming; menu: the computer races behind it; results: the player has finished. */
export type RaceStage = "loading" | "menu" | "race" | "pause" | "results";

/** The game: from the menu to the race and its results, here or in the scene of another track. */
export class RaceGame extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceGame", type: ClassType.EntityBehaviour, path: "Drift",
        description: "Runs the game: the menu, the races and what comes after them.",
    };

    /** The scene with it opens with the menu; the others go straight to a race. */
    opensWithMenu = false;

    readonly onStage = new Signal<RaceStage>();
    readonly onResult = new Signal<RaceResult>();

    readonly _save = new Save("omega-drift");
    private readonly _progress = new Progress(this._save);
    private _stage: RaceStage = "loading";
    private _session: Session | null = null;
    private _travelling = false;

    constructor() {
        super("RaceGame");
    }

    protected override onStart(): void {
        const controls = this.need(DriveControls), field = this.need(RaceField);
        this.own(controls.onPause.on(() => (this._stage === "pause" ? this.resume() : this.pause())));
        this.own(controls.onReset.on(() => this.putBack()));
        this.own(this.need(PlayerRun).onFinish.on(() => this.finish()));
        // Behind the menu the race starts over when everyone has finished.
        this.own(field.onPlayerStep.on(() => {
            if (!this._session && field.racers.every((racer) => racer.race.phase === "done")) field.restart();
        }));
        const hidden = () => { if (document.hidden) this.pause(); };
        document.addEventListener("visibilitychange", hidden);
        this.own(() => document.removeEventListener("visibilitychange", hidden));
    }

    protected override onReady(): void {
        const arrived = Session.arrive(this.sceneName);
        if (arrived) void this.play(arrived);
        else if (this.opensWithMenu) void this.showMenu();
        else void this.play(new Session("race", this.sceneName, false, this._progress.car));
    }

    protected override onUpdate(): void {
        this.need(RaceField).input = this._stage === "race" ? this.need(DriveControls).input : NO_INPUT;
    }

    // --- What the others ask ---

    get stage(): RaceStage {
        return this._stage;
    }

    /** What is being played, or null behind the menu. */
    get session(): Session | null {
        return this._session;
    }

    get progress(): Progress {
        return this._progress;
    }

    /** Whether the player has a car on the track. */
    get isDriving(): boolean {
        return this._stage === "race";
    }

    get sceneName(): string {
        return Scenes.current ?? this.scene.name;
    }

    /** The track as it is remembered: the other way round it is another one. */
    get trackName(): string {
        return this._session?.reversed ? `${this.sceneName} reversed` : this.sceneName;
    }

    get garage(): CarOffer[] {
        return this.findAll(CarOffer).sort((a, b) => a.order.value - b.order.value);
    }

    /** Whether the player wants help to drift. */
    get assist(): boolean {
        return this._save.get("assist", true);
    }

    set assist(on: boolean) {
        this._save.set("assist", on);
        this.applyAssist();
    }

    // --- What the menus do ---

    /** Starts a race, here or where its track is. */
    async play(session: Session): Promise<void> {
        if (session.scene !== this.sceneName) return this.travel(session);
        const field = this.need(RaceField), track = this.need(RaceTrack);
        this._session = session;
        this.go("loading");
        if (await field.line(session.reversed ? track.reversedLine : track.line, lineupOf(session, this.garage))) this.start();
    }

    private async travel(session: Session): Promise<void> {
        // Asking again while it loads would start over.
        if (this._travelling) return;
        this._travelling = true;
        session.travel();
        try {
            await Scenes.load(session.scene);
        } finally {
            this._travelling = false;
        }
    }

    restart(): void {
        this.need(RaceField).restart();
        // The computer took the wheel after the flag.
        this.need(RaceField).player!.driver = null;
        this.start();
    }

    private start(): void {
        if (!this.scene?.isRunning) return;
        this.applyAssist();
        this.need(RaceField).running = true;
        this.go("race");
    }

    private applyAssist(): void {
        const player = this.need(RaceField).player;
        if (player) player.car.state.assist = player.driver ? true : this.assist;
    }

    async showMenu(): Promise<void> {
        const field = this.need(RaceField);
        this._session = null;
        this.go("menu");
        if (await field.line(this.need(RaceTrack).line, showLineup(this.garage))) field.running = true;
    }

    pause(): void {
        if (this._stage !== "race") return;
        this.need(RaceField).running = false;
        this.go("pause");
    }

    resume(): void {
        if (this._stage !== "pause") return;
        this.need(RaceField).running = true;
        this.go("race");
    }

    /** Back on the road after a bad crash. The race goes on. */
    putBack(): void {
        const field = this.need(RaceField), { player } = field;
        if (this._stage !== "race" || !player || held(player.race)) return;
        field.putBack(player);
        this.applyAssist();
    }

    private finish(): void {
        const field = this.need(RaceField), { score } = this.need(PlayerRun), player = field.player!;
        const order = standings(field.racers.map((racer) => racer.race)), lap = bestLap(player.race), points = score.total + pending(score);
        const won = this._session?.reversed ? { lap: 0, drift: 0 } : this._progress.recordRace(this.sceneName, field.track.length, lap, points);
        const cup = this._session?.championship;
        cup?.add(order);
        if (cup?.isOver) this._progress.recordCup(cup.cup.name, cup.place);
        // Someone must drive the car home.
        player.driver = makeRival(0.2, 0, false);
        this.onResult.emit({
            order, place: order.indexOf(0) + 1, total: player.race.total, lap, points,
            bestChain: Math.max(score.best, pending(score)), lapMedal: won.lap, driftMedal: won.drift,
        });
        this.go("results");
    }

    private go(stage: RaceStage): void {
        this._stage = stage;
        this.onStage.emit(stage);
    }
}
