import { ClassMetadata, ClassType, header, hidden, range, Scenes, ScriptBehaviour, Signal, tooltip, unit } from "omega-game-engine";
import { GolfHole } from "../course/GolfHole";
import { createStages } from "../flow/createStages";
import { Stage, StageName } from "../flow/Stage";
import type { BallState, Shot } from "../rules/ballFlight";
import { HoleMap } from "../rules/HoleMap";
import type { GolfMatch, GolfPlayer } from "../rules/match";
import { holeScenes, modeOf, RANGE_SCENE } from "../rules/modes";
import { EndedShot, judgeNearest, judgeRange, judgeStroke, Outcome } from "../rules/outcome";
import { ringPoints } from "../rules/rings";
import { Round, RoundSetup } from "../rules/Round";
import { distance, dropSpot, Spot } from "../rules/surfaces";
import type { Swing } from "../rules/swing";
import { GolfBall } from "./GolfBall";
import { GolfControls } from "./GolfControls";
import { Golfer } from "./Golfer";
import { LandingMarker } from "./LandingMarker";
import { PlayerColors } from "./PlayerColors";
import { Stance } from "./Stance";
import { WaitingBalls } from "./WaitingBalls";

/**
 * The game on this hole: whose turn it is and which stage it is in. Each stage
 * (aiming, the flight, the result…) is a class of its own in `flow/`; everyone
 * else follows the signals. The round itself goes from scene to scene.
 */
export class GolfGame extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfGame", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Runs the game on this hole: turns, strokes and what happens after each shot.",
    };

    @header("Times")
    @tooltip("The flight over the hole before the first shot.")
    @unit("s") @range(0.5, 10, 0.1)
    introTime = 3.2;

    @tooltip("How long the result of a shot stays, unless someone goes on.")
    @unit("s") @range(1, 15, 0.5)
    resultTime = 4;

    @header("Green")
    @tooltip("A ball on the green nearer than this is putted without the pole.")
    @unit("m") @range(0, 30, 0.5)
    poleDistance = 6;

    @hidden readonly onStage = new Signal<StageName>();
    /** The turn went to a player: the camera cuts to them. */
    @hidden readonly onTurn = new Signal();
    /** How far the flight over the hole is: 0 to 1. */
    @hidden readonly onIntro = new Signal<number>();
    @hidden readonly onHit = new Signal<{ shot: Shot; power: number }>();
    @hidden readonly onResult = new Signal<Outcome>();
    @hidden readonly onAnnounce = new Signal<string>();
    @hidden readonly onPaused = new Signal<boolean>();
    @hidden readonly onMap = new Signal<boolean>();

    private _parts!: GameParts;
    private _stages!: Map<StageName, Stage>;
    private _stage!: Stage;
    private _stance!: Stance;
    private _waiting!: WaitingBalls;
    private _round!: Round;
    private _target!: HoleMap;
    private _strokes = 0;
    private _shotFrom: Spot = { x: 0, z: 0 };
    private _shot: { shot: Shot; power: number } | null = null;
    private _outcome: Outcome | null = null;
    private _paused = false;
    private _map = false;
    private _menuFirst = false;
    private _travelling = false;

    protected override onStart(): void {
        this._parts = {
            hole: this.need(GolfHole), ball: this.need(GolfBall), golfer: this.need(Golfer),
            marker: this.need(LandingMarker), colors: this.need(PlayerColors), controls: this.need(GolfControls),
        };
        this._stance = new Stance(this);
        this._waiting = new WaitingBalls(this);
        this.own(() => this._waiting.remove());
        this._stages = createStages(this);
        this._stage = this._stages.get("menu")!;
        this.listen(this._parts);
        // A hole played on its own, straight from the editor, is a round of one hole.
        const alone = () => new Round({ mode: modeOf("round"), names: ["Player 1"] }, [{ scene: this.sceneName, from: "tee" }]);
        const arrived = Round.arrive(this.sceneName);
        this._round = arrived ?? alone();
        this._menuFirst = !arrived && this.sceneName === RANGE_SCENE;
    }

    private listen({ controls, golfer, ball }: GameParts): void {
        const input = <T>(signal: Signal<T>, act: (value: T) => void) => {
            this.own(signal.on((value) => { if (!this._paused) act(value); }));
        };
        input(controls.onTurn, (angle) => this._stage.turn(angle));
        input(controls.onClub, (step) => this._stage.changeClub(step));
        input(controls.onBackswing, (share) => this._stage.takeBack(share));
        input(controls.onSwing, (swing) => this._stage.swing(swing));
        input(controls.onMap, () => this._stage.toggleMap());
        input(controls.onContinue, () => this._stage.skip());
        this.own(controls.onPause.on(() => this.setPaused(!this._paused)));
        this.own(golfer.onStrike.on(() => this.strike()));
        this.own(ball.onStopped.on((state) => this.judge(state)));
        // Leaving the page pauses the game.
        const hidden = () => { if (document.hidden) this.setPaused(true); };
        document.addEventListener("visibilitychange", hidden);
        this.own(() => document.removeEventListener("visibilitychange", hidden));
    }

    protected override onReady(): void {
        this._parts.hole.survey();
        this._target = this._parts.hole.map;
        this._parts.marker.visible = false;
        this._parts.ball.place(this._target.field, this._parts.hole.tee);
        void this._parts.golfer.whenReady().then(() => { if (this.scene?.isRunning) this.begin(); });
    }

    private begin(): void {
        if (this._menuFirst) this.go("menu");
        else this.startHole(true);
    }

    override update(dt: number): void {
        if (!this._paused) this._stage.tick(dt);
    }

    // --- What the others ask ---

    get parts(): GameParts {
        return this._parts;
    }

    get stance(): Stance {
        return this._stance;
    }

    get stage(): StageName {
        return this._stage.name;
    }

    get round(): Round {
        return this._round;
    }

    get match(): GolfMatch {
        return this._round.match;
    }

    get player(): GolfPlayer {
        return this.match.player;
    }

    get strokes(): number {
        return this._strokes;
    }

    get paused(): boolean {
        return this._paused;
    }

    /** The course with what this shot goes for as its cup: the flag, or a target of the range. */
    get target(): HoleMap {
        return this._target;
    }

    get metresLeft(): number {
        return distance(this._parts.ball.spot, this._target.field.cup);
    }

    get sceneName(): string {
        return Scenes.current ?? this.scene.name;
    }

    /** Takes the pole out of the hole for the short putts. */
    tendFlag(): void {
        const flag = this._parts.hole.flag;
        if (flag) flag.poleIn = this._stance.club !== "putter" || this.metresLeft > this.poleDistance;
    }

    /** The view from above the hole. */
    get mapView(): boolean {
        return this._map;
    }

    set mapView(shown: boolean) {
        if (shown === this._map) return;
        this._map = shown;
        this.onMap.emit(shown);
    }

    // --- What the menus and the stages do ---

    go(stage: StageName): void {
        this._stage.leave();
        this._parts.controls.drop();
        this._stage = this._stages.get(stage)!;
        this._stage.start();
        this.onStage.emit(stage);
    }

    setPaused(paused: boolean): void {
        if (paused === this._paused || (paused && ["menu", "card", "over"].includes(this.stage))) return;
        // What is held now is not a swing afterwards.
        this._parts.controls.drop();
        this._stage.takeBack(null);
        this._paused = paused;
        this._parts.ball.active = this._parts.golfer.active = !paused;
        this._parts.golfer.paused = paused;
        this.onPaused.emit(paused);
    }

    startRound(setup: RoundSetup): void {
        void this.play(new Round(setup, setup.mode.stops(holeScenes(Scenes.names))));
    }

    restart(): void {
        void this.play(this._round.again());
    }

    openMenu(): void {
        if (this.sceneName !== RANGE_SCENE && Scenes.names.includes(RANGE_SCENE)) return void this.travelTo(RANGE_SCENE);
        this.setPaused(false);
        this._parts.ball.place(this._target.field, this._parts.hole.tee);
        this._waiting.hide();
        this.go("menu");
    }

    /** The flight over the hole has ended. */
    endIntro(): void {
        this.go("aim");
        this.announceTurn();
    }

    /** The club comes down. */
    hit(swing: Swing): void {
        this._shot = { shot: this._stance.shotOf(swing), power: swing.power };
        this._parts.golfer.swing(swing.power);
        this.onHit.emit(this._shot);
        this.go("swing");
    }

    /** On from the result: the next shot, the next player or the scorecard. */
    goOn(): void {
        const { match } = this, outcome = this._outcome!;
        if (outcome.done) return this.finishHole(outcome.score);

        const { field } = this._target, player = match.current;
        const spot = this.nextSpot(outcome);
        match.leaveBall({ spot, metresLeft: distance(spot, field.cup), strokes: this._strokes });
        if (match.current !== player) return this.startTurn();
        // Still the farthest, or alone: the same player goes on.
        if (outcome.next !== "here") this._parts.ball.place(field, spot);
        this.go("aim");
    }

    /** Where the next shot of the current player is from. */
    private nextSpot({ next }: Outcome): Spot {
        const { spot } = this._parts.ball;
        if (next === "again") return this._shotFrom;
        return next === "drop" ? dropSpot(this._target.field.ground, this._shotFrom, spot) : spot;
    }

    leaveCard(): void {
        if (this.match.isOver) this.go("over");
        else void this.play(this._round);
    }

    // --- The turn ---

    /** Plays the current turn of a round: here, or in the scene where it is. */
    private async play(round: Round): Promise<void> {
        this.setPaused(false);
        this._round = round;
        if (round.stop.scene === this.sceneName) {
            this._parts.hole.changeWind();
            return this.startHole(round.mode.id !== "range" || round.match.turn === 0);
        }
        round.travel();
        await this.travelTo(round.stop.scene);
    }

    /** Opens a scene. Asking again while it loads changes nothing, or it would start over. */
    private async travelTo(scene: string): Promise<void> {
        if (this._travelling) return;
        this._travelling = true;
        try {
            await Scenes.load(scene);
        } finally {
            this._travelling = false;
        }
    }

    /** Everyone gets to the tee. `intro`: the hole is seen from above first. */
    private startHole(intro: boolean): void {
        this.match.pars[this.match.turn] = this._parts.hole.par;
        if (!intro) return this.startTurn();
        this.showPlayer();
        this.go("intro");
        this.onTurn.emit();
    }

    /** It is the current player's turn, from the tee or from where their ball lies. */
    private startTurn(): void {
        this.showPlayer();
        this.go("aim");
        this.onTurn.emit();
        this.announceTurn();
    }

    /** Puts the current player at their ball, and shows the balls of the others. */
    private showPlayer(): void {
        const { hole, golfer, ball, colors } = this._parts, { current, lie, waiting } = this.match;
        if (hole.targets.length) this.pickTarget();
        this._strokes = lie?.strokes ?? 0;
        ball.place(this._target.field, lie?.spot ?? hole.startOf(this._round.stop.from));
        golfer.wear(colors.of(current));
        this._waiting.show(waiting);
    }

    /** At the range people start on the middle target, and the computer tries any of them. */
    private pickTarget(): void {
        const { targets, map } = this._parts.hole;
        const middle = Math.floor(targets.length / 2), any = Math.floor(Math.random() * targets.length);
        const cup = targets[this.player.cpu ? any : middle];
        this._target = { field: { ...map.field, cup }, fairway: [] };
    }

    /** Who plays alone knows. */
    private announceTurn(): void {
        if (this.match.players.length < 2) return;
        this.onAnnounce.emit(this.player.cpu ? "The computer's turn" : `${this.player.name}'s turn`);
    }

    private strike(): void {
        if (!this._shot) return;
        this._shotFrom = this._parts.ball.spot;
        this._parts.ball.strike(this._shot.shot);
        this._shot = null;
        this._strokes++;
        this.go("flight");
    }

    /** The ball stopped: what the shot was worth. */
    private judge({ phase }: BallState): void {
        const { ball } = this._parts;
        const shot: EndedShot = {
            phase,
            lie: this._target.field.ground.surface(ball.spot.x, ball.spot.z),
            length: distance(this._shotFrom, ball.spot),
            left: this.metresLeft,
        };
        this._outcome = this.outcomeOf(shot);
        // A ball lost counts one stroke more.
        if (this.match.scoring === "strokes") this._strokes = this._outcome.score;
        this.onResult.emit(this._outcome);
        this.go("result");
    }

    private outcomeOf(shot: EndedShot): Outcome {
        const { hole, ball } = this._parts;
        switch (this.match.scoring) {
            case "strokes": return judgeStroke(shot, this._strokes, hole.par);
            case "metres": return judgeNearest(shot);
            default: return judgeRange(shot, shot.phase === "rest" ? ringPoints(hole.targets, ball.spot) : 0);
        }
    }

    /** The current player is done with this hole. */
    private finishHole(score: number): void {
        const next = this.match.finish(score);
        if (next === "player") this.startTurn();
        // The balls of the range follow one another; their card comes at the end.
        else if (next === "turn" && this._round.mode.id === "range") void this.play(this._round);
        else this.go("card");
    }
}

/** The parts of the scene the game works with. */
export interface GameParts {
    hole: GolfHole;
    ball: GolfBall;
    golfer: Golfer;
    marker: LandingMarker;
    colors: PlayerColors;
    controls: GolfControls;
}
