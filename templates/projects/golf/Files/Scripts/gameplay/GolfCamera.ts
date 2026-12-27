import { Camera, ClassMetadata, ClassType, header, range, ScriptBehaviour, Smooth, tooltip, unit } from "omega-game-engine";
import { Vec, Vec3 } from "../core/Vec";
import { CameraViews, LOWEST, View } from "./CameraViews";
import { GolfBall } from "./GolfBall";
import { GolfGame } from "./GolfGame";

/**
 * Moves the camera through the game: over the hole, behind the ball, then after
 * it. `CameraViews` says where it should be at each moment, and this script
 * takes it there smoothly.
 */
export class GolfCamera extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfCamera", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Moves this camera to the best view of each moment.",
    };

    @header("Aiming")
    @tooltip("How far behind the ball while aiming.")
    @unit("m") @range(2, 15, 0.1)
    aimDistance = 4.8;

    @unit("m") @range(0.5, 8, 0.1)
    aimHeight = 2.4;

    @tooltip("To the right of the line, as the golfer stands on its left.")
    @unit("m") @range(-2, 3, 0.1)
    aimSide = 0.8;

    @tooltip("While the club swings the view goes in on the ball: the share of the distance that stays.")
    @range(0.4, 1, 0.05)
    swingZoom = 0.8;

    @header("After the strike")
    @tooltip("After the strike the camera stays this long and watches the ball go.")
    @unit("s") @range(0, 3, 0.05)
    watchTime = 0.6;

    @tooltip("Then it sets off after the ball, and takes this long to reach it.")
    @unit("s") @range(0.1, 4, 0.05)
    catchUpTime = 1.1;

    @tooltip("The share of both times for a putt.")
    @range(0, 1, 0.05)
    puttShare = 0.6;

    @tooltip("How far behind a ball on its way. Near, as the ball is small.")
    @unit("m") @range(0.5, 10, 0.05)
    chaseBack = 1.7;

    @tooltip("How high over a ball on its way.")
    @unit("m") @range(0.1, 5, 0.05)
    chaseUp = 0.5;

    @header("Map")
    @tooltip("The share of the fog that stays in the view from above.")
    @range(0, 1, 0.05)
    mapFog = 0.25;

    private _game!: GolfGame;
    private _ball!: GolfBall;
    private _views!: CameraViews;

    /** Where the camera was put in the editor: the menu is seen from there. */
    private _menuEye!: Vec3;
    private _sceneFog = 0;
    /** How far the flight over the hole is: 0 to 1. */
    private _introProgress = 0;

    /** Where the camera would be with no wait after the strike, and what it looks at. */
    private _eye: Vec3 = [0, 0, 0];
    private _look: Vec3 = [0, 0, 0];
    /** The next view comes at once, with no movement. */
    private _cut = false;
    private _lastBall: Vec3 = [0, 0, 0];
    /** Seconds since the strike, and where the camera was then. Null when no ball is on its way. */
    private _chase: { time: number; from: Vec3 } | null = null;

    protected override onStart(): void {
        const game = this._game = this.need(GolfGame);
        this._ball = this.need(GolfBall);
        this._views = new CameraViews(game, this);
        this._menuEye = Vec.of(this.transform.worldPosition);

        this.own(game.onTurn.on(() => { this._cut = true; }));
        this.own(game.onIntro.on((progress) => { this._introProgress = progress; }));
        this.own(this._ball.onMoved.on((dt) => this.move(dt)));

        this._sceneFog = this.scene.sceneFog.density;
        this.own(game.onMap.on((shown) => { this.setFog(shown ? this.mapFog : 1); }));
        this.own(() => this.setFog(1));
    }

    private setFog(share: number): void {
        this.scene.sceneFog.density = this._sceneFog * share;
    }

    override update(dt: number): void {
        // The ball moves after this script. While it does, the camera waits for `onMoved`, or the picture would shake.
        if (!this._ball.moving) this.move(dt);
    }

    private move(dt: number): void {
        // The course is read in the first frames.
        if (!this._game.target) return;
        const inFlight = this._game.stage === "flight";
        if (inFlight && !this._chase) this._chase = { time: 0, from: this._eye };
        if (this._game.stage === "menu") this._cut = true;

        const view = this.currentView();
        this.moveWithBall(inFlight);
        this.approach(view, inFlight, dt);

        const position = this._chase ? this.chasePosition(this._chase, dt) : this._eye;
        if (this._chase && !inFlight) this.endChase(position);

        this.transform.setLocalPosition(...position);
        this.transform.lookAt(this._look);
        // The picture of this frame is already from here.
        Camera.mainCamera?.refreshMatrices();
    }

    private currentView(): View {
        const { stage, mapView } = this._game;
        switch (stage) {
            case "menu": return this._views.menu(this._menuEye);
            case "intro": return this._views.overTheHole(this._introProgress);
            case "aim": return mapView ? this._views.fromAbove() : this._views.behindBall();
            case "swing": return this._views.behindBall();
            default: return this._views.afterBall();
        }
    }

    /** Moves as much as the ball did, so that a fast one does not get away while the view settles behind it. */
    private moveWithBall(inFlight: boolean): void {
        const ball = Vec.of(this._ball.state.pos), moved = Vec.add(ball, this._lastBall, -1);
        this._lastBall = ball;
        if (!inFlight) return;
        this._eye = Vec.add(this._eye, moved);
        this._look = Vec.add(this._look, moved);
    }

    /** Goes part of the way to a view: smoothly, unless there is a cut. */
    private approach(view: View, inFlight: boolean, dt: number): void {
        const eyeShare = this._cut ? 1 : Smooth.follow(inFlight ? 3 : 4, dt);
        const lookShare = this._cut ? 1 : Smooth.follow(inFlight ? 8 : 5, dt);
        this._eye = Vec.lerp(this._eye, view.eye, eyeShare);
        this._look = Vec.lerp(this._look, view.look, lookShare);
        this._cut = false;
    }

    /** After the strike the camera first stays and watches (`watchTime`), then catches up with the ball (`catchUpTime`). */
    private chasePosition(chase: { time: number; from: Vec3 }, dt: number): Vec3 {
        const share = this._game.stance.club === "putter" ? this.puttShare : 1;
        const start = this.watchTime * share, end = start + this.catchUpTime * share;
        chase.time += dt;
        const position = Vec.lerp(chase.from, this._eye, Smooth.step(start, end, chase.time));
        // Over a hill on the way, but no higher than where it is going.
        const lowest = this._views.height({ x: position[0], z: position[2] }) + LOWEST;
        position[1] = Math.max(position[1], Math.min(this._eye[1], lowest));
        return position;
    }

    /** The ball stopped, maybe before the camera got to it: the rest of the way is like any other change of view. */
    private endChase(position: Vec3): void {
        this._eye = position;
        this._chase = null;
    }
}
