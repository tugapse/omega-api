import { ClassMetadata, ClassType, hidden, PhysicsWorld, range, ScriptBehaviour, Signal } from "omega-game-engine";
import { createStages } from "../flow/createStages";
import { Stage, StageName } from "../flow/Stage";
import { ArcadeGame, multiplierFor } from "../rules/arcade";
import { CpuSkill } from "../rules/cpu";
import { Match, Player, ScoredGame } from "../rules/match";
import { Mode, MODES } from "../rules/modes";
import { levelLayout, ObstacleSpec } from "../rules/obstacleLanes";
import { RollResult } from "../rules/results";
import { NextRoll } from "../rules/scoring";
import { BALL, ThrowParams } from "../rules/throwing";
import { AimGuide } from "./AimGuide";
import { Ball } from "./Ball";
import { Bowler } from "./Bowler";
import { Impact } from "./Impacts";
import { Lane } from "./Lane";
import { ObstacleCourse } from "./obstacles/ObstacleCourse";
import { PinDeck } from "./PinDeck";
import { PlayerColors } from "./PlayerColors";
import { PlayerControls } from "./PlayerControls";
import { Replay } from "./Replay";
import { Sweeper } from "./Sweeper";

export interface MatchSetup {
    mode: Mode;
    names: string[];
    cpu?: CpuSkill;
}

/**
 * The match: who plays, where they stand and aim, and which stage the turn is
 * in. Each stage (aiming, rolling, sweeping…) is a class of its own in
 * `flow/`; everyone else follows the signals.
 */
export class BowlingGame extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "BowlingGame", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Runs the match: turns, scores and what happens in each turn.",
    };

    /** How long a result stays on the screen. Seconds. */
    @range(0.5, 6, 0.1)
    resultTime = 1.8;
    /** Show strikes and hard spares again in slow motion. */
    replays = true;
    /** How far to the side a throw can be aimed. Radians. */
    @range(0.01, 0.2, 0.005)
    maxAim = 0.07;

    @hidden readonly onStage = new Signal<StageName>();
    @hidden readonly onScore = new Signal();
    @hidden readonly onPins = new Signal();
    @hidden readonly onThrow = new Signal<ThrowParams>();
    @hidden readonly onResult = new Signal<RollResult>();
    @hidden readonly onSweep = new Signal();
    @hidden readonly onAnnounce = new Signal<string>();
    @hidden readonly onPaused = new Signal<boolean>();
    @hidden readonly onReplayImpact = new Signal<Impact>();

    private _parts!: GameParts;
    private _stages!: Map<StageName, Stage>;
    private _stage!: Stage;
    private _setup: MatchSetup = { mode: MODES[0], names: ["Player 1"] };
    private _match = new Match(["Player 1"]);
    private _spots: { x: number; aim: number }[] = [{ x: 0, aim: 0 }];
    private _shown = 0;
    private _paused = false;
    private _controls!: PlayerControls;

    protected override onStart(): void {
        this._parts = {
            lane: this.need(Lane), ball: this.need(Ball), deck: this.need(PinDeck), bowler: this.need(Bowler),
            sweeper: this.need(Sweeper), guide: this.need(AimGuide), course: this.need(ObstacleCourse),
            replay: this.need(Replay), colors: this.need(PlayerColors),
        };
        this._stages = createStages(this);
        this._stage = this._stages.get("menu")!;
        const controls = this._controls = this.need(PlayerControls);
        const input = <T>(signal: Signal<T>, act: (value: T) => void) => {
            this.own(signal.on((value) => { if (!this._paused) act(value); }));
        };
        input(controls.onMove, (dx) => this._stage.move(dx));
        input(controls.onTurn, (angle) => this._stage.turn(angle));
        input(controls.onAimAt, (spot) => this._stage.aimAt(spot.x, spot.z));
        input(controls.onThrow, (t) => this._stage.bowl(t));
        input(controls.onContinue, () => this._stage.skip());
        this.own(controls.onPause.on(() => this.setPaused(!this._paused)));
        this.own(this._parts.replay.onImpact.on((impact) => this.onReplayImpact.emit(impact)));
        // Leaving the page pauses the game.
        const hidden = () => { if (document.hidden) this.setPaused(true); };
        document.addEventListener("visibilitychange", hidden);
        this.own(() => document.removeEventListener("visibilitychange", hidden));
    }

    protected override onReady(): void {
        this._stage.start();
        this.onStage.emit("menu");
    }

    override update(dt: number): void {
        if (!this._paused) this._stage.tick(dt);
    }

    // --- What the others ask ---

    get parts(): GameParts {
        return this._parts;
    }

    get stage(): StageName {
        return this._stage.name;
    }

    get paused(): boolean {
        return this._paused;
    }

    get setup(): MatchSetup {
        return this._setup;
    }

    get match(): Match {
        return this._match;
    }

    get player(): Player {
        return this._match.player;
    }

    get next(): NextRoll {
        return this.player.game.next!;
    }

    /** The player on the scoreboard: the one who just bowled, until the turn changes hands. */
    get shownPlayer(): number {
        return this._shown;
    }

    /** Where the current player stands and aims; kept between their turns. */
    get spot(): { x: number; aim: number } {
        return this._spots[this._match.current];
    }

    levelOf(game: ScoredGame): number {
        return game instanceof ArcadeGame ? game.level : 0;
    }

    /** What stands on the current player's lane. */
    get laneLayout(): ObstacleSpec[] {
        const level = this.levelOf(this.player.game);
        return level ? levelLayout(level) : [];
    }

    // --- What the menus and stages do ---

    go(stage: StageName): void {
        this._stage.leave();
        this._stage = this._stages.get(stage)!;
        this._stage.start();
        this.onStage.emit(stage);
    }

    startMatch(setup: MatchSetup = this._setup): void {
        this.setPaused(false);
        this._controls.drop();
        this._setup = setup;
        this._match = Match.withPlayers(setup.names.length, setup.mode.newGame, setup.cpu);
        this._match.players.forEach((player, i) => { if (!player.cpu) player.name = setup.names[i] || player.name; });
        this._spots = this._match.players.map(() => ({ x: 0, aim: 0 }));
        this.showPlayer();
        this.clearTable();
        void this._parts.course.build(this.laneLayout).then(() => this._parts.course.rise());
        this.onScore.emit();
        this.go("aim");
    }

    openMenu(): void {
        this.setPaused(false);
        this.clearTable();
        void this._parts.course.build([]);
        this.go("menu");
    }

    /** Stops everything that moves; the scene is still drawn. */
    setPaused(paused: boolean): void {
        if (paused === this._paused || (paused && (this.stage === "menu" || this.stage === "over"))) return;
        this._paused = paused;
        this._controls.drop();
        PhysicsWorld.main!.paused = paused || this._parts.replay.isPlaying;
        this._parts.sweeper.active = this._parts.replay.active = !paused;
        this._parts.bowler.paused = paused;
        this.onPaused.emit(paused);
    }

    /** The turn goes to whoever is next: their colour, spot and scoreboard. */
    passTurn(): void {
        this.showPlayer();
        const level = this.levelOf(this.player.game);
        const who = this.player.cpu ? "The computer's turn" : `${this.player.name}'s turn`;
        this.announce(level ? `${who} · Level ${level}` : who);
        this.onScore.emit();
    }

    announceLevel(): void {
        const level = this.levelOf(this.player.game);
        this.announce(`Level ${level} · points ×${multiplierFor(level)}`);
    }

    /** Moves the ball, the bowler and the arrows to the player's spot. */
    takeSpot(): void {
        const { x, aim } = this.spot;
        this._parts.ball.place(x);
        this._parts.bowler.stepTo(x);
        this._parts.guide.point(x, aim);
    }

    moveTo(x: number): void {
        const limit = this._parts.lane.halfWidth - BALL.radius;
        this.spot.x = Math.min(limit, Math.max(-limit, x));
        this.takeSpot();
    }

    aim(angle: number): void {
        this.spot.aim = Math.min(this.maxAim, Math.max(-this.maxAim, angle));
        this.takeSpot();
    }

    private announce(text: string): void {
        this.onAnnounce.emit(text);
    }

    private showPlayer(): void {
        this._shown = this._match.current;
        this._parts.bowler.wear(this._parts.colors.of(this._shown));
    }

    private clearTable(): void {
        const { sweeper, replay, deck } = this._parts;
        sweeper.cancel();
        replay.stop();
        deck.rack(this.player.game.next?.rack?.map((index) => index + 1));
        this.onPins.emit();
    }
}

/** The parts of the scene the match works with. */
export interface GameParts {
    lane: Lane;
    ball: Ball;
    deck: PinDeck;
    bowler: Bowler;
    sweeper: Sweeper;
    guide: AimGuide;
    course: ObstacleCourse;
    replay: Replay;
    colors: PlayerColors;
}
