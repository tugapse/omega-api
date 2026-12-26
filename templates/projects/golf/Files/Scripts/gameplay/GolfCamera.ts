import { Camera, ClassMetadata, ClassType, header, range, ScriptBehaviour, Smooth, tooltip, unit } from "omega-game-engine";
import { Vec, Vec3 } from "../core/Vec";
import { distance, Spot, spotAlong } from "../rules/surfaces";
import { GolfBall } from "./GolfBall";
import { GolfGame } from "./GolfGame";

/** The camera stays at least this high over the ground. Metres. */
const LOWEST = 0.35;

interface View {
    eye: Vec3;
    look: Vec3;
}

/** Frames the game: over the hole, behind the ball, then after it. In the menu it stays where it was put in the editor. */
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
    private _ballBody!: GolfBall;
    private _home!: Vec3;
    private _eye: Vec3 = [0, 0, 0];
    private _look: Vec3 = [0, 0, 0];
    private _intro = 0;
    private _fog = 0;
    private _cut = false;
    /** Where the ball was in the last frame. */
    private _ball: Vec3 = [0, 0, 0];
    /** Seconds since the strike, and where the camera was then; null when no ball is on its way. */
    private _chase: { time: number; from: Vec3 } | null = null;

    protected override onStart(): void {
        this._game = this.need(GolfGame);
        this._ballBody = this.need(GolfBall);
        this._home = Vec.of(this.transform.worldPosition);
        this._fog = this.scene.sceneFog.density;
        this.own(() => { this.scene.sceneFog.density = this._fog; });
        this.own(this._game.onTurn.on(() => { this._cut = true; }));
        this.own(this._ballBody.onMoved.on((dt) => this.follow(dt)));
        this.own(this._game.onIntro.on((share) => { this._intro = share; }));
        this.own(this._game.onMap.on((shown) => { this.scene.sceneFog.density = this._fog * (shown ? this.mapFog : 1); }));
    }

    override update(dt: number): void {
        // A ball on its way moves after this camera: it waits for it, or the picture would shake.
        if (!this._ballBody.moving) this.follow(dt);
    }

    private follow(dt: number): void {
        // The course is read in the first frames.
        if (!this._game.target) return;
        const { stage } = this._game;
        if (stage === "menu") this._cut = true;
        const view = stage === "menu" ? this.fromHome() : this.view();
        const inFlight = stage === "flight";
        if (inFlight) this._chase ??= { time: 0, from: this._eye };
        this.goWithBall(inFlight);
        this._eye = Vec.lerp(this._eye, view.eye, this._cut ? 1 : Smooth.follow(inFlight ? 3 : 4, dt));
        this._look = Vec.lerp(this._look, view.look, this._cut ? 1 : Smooth.follow(inFlight ? 8 : 5, dt));
        this._cut = false;
        this.transform.setLocalPosition(...this.catchUp(inFlight, dt));
        this.transform.lookAt(this._look);
        // The picture of this frame is already from here.
        Camera.mainCamera?.refreshMatrices();
    }

    /** Where the camera is on its way from where the ball was hit to its place behind the ball. */
    private catchUp(inFlight: boolean, dt: number): Vec3 {
        if (!this._chase) return this._eye;
        const chase = this._chase, share = this._game.stance.club === "putter" ? this.puttShare : 1, wait = this.watchTime * share;
        chase.time += dt;
        const there = Smooth.step(wait, wait + this.catchUpTime * share, chase.time), eye = Vec.lerp(chase.from, this._eye, there);
        eye[1] = Math.max(eye[1], Math.min(this._eye[1], this.height({ x: eye[0], z: eye[2] }) + LOWEST));
        if (!inFlight) {
            // The ball stopped first: the rest of the way is like any other change of view.
            this._eye = eye;
            this._chase = null;
        }
        return eye;
    }

    /** Moves as much as the ball did, so a fast one does not get away while the view settles behind it. */
    private goWithBall(moving: boolean): void {
        const [x, y, z] = this._game.parts.ball.state.pos, [x0, y0, z0] = this._ball;
        this._ball = [x, y, z];
        if (!moving) return;
        const go = (point: Vec3): Vec3 => [point[0] + x - x0, point[1] + y - y0, point[2] + z - z0];
        this._eye = go(this._eye);
        this._look = go(this._look);
    }

    private view(): View {
        const { stage, mapView } = this._game;
        if (stage === "intro") return this.overTheHole();
        if (stage === "aim" && mapView) return this.fromAbove();
        return stage === "aim" || stage === "swing" ? this.behindBall() : this.afterBall();
    }

    private height({ x, z }: Spot): number {
        return this._game.target.field.ground.height(x, z);
    }

    private at(spot: Spot, up = 0): Vec3 {
        return [spot.x, this.height(spot) + up, spot.z];
    }

    /** On the golfer, from where the camera was put. */
    private fromHome(): View {
        return { eye: this._home, look: this.at(this._game.parts.ball.spot, 1) };
    }

    /** From high behind the flag down to the tee. */
    private overTheHole(): View {
        const tee = this._game.parts.ball.spot, { cup } = this._game.target.field;
        const length = distance(tee, cup), line = Math.atan2(cup.x - tee.x, tee.z - cup.z);
        const t = Smooth.step(0, 1, this._intro), middle = this.at(spotAlong(tee, line, length / 2));
        return {
            eye: Vec.lerp(this.at(spotAlong(tee, line, length + 40), 45), this.at(spotAlong(tee, line, -6), 3), t),
            look: Vec.lerp(middle, [cup.x, middle[1], cup.z], (1 - t) * 0.6),
        };
    }

    /** Down on the ball, the marker and the flag. */
    private fromAbove(): View {
        const { parts, stance, target, metresLeft } = this._game;
        const ball = parts.ball.spot, mark = parts.marker.spot, { cup } = target.field;
        const middle = { x: (ball.x + mark.x + cup.x) / 3, z: (ball.z + mark.z + cup.z) / 3 };
        const span = Math.max(metresLeft, distance(ball, mark), 20);
        const eye = spotAlong(middle, stance.aim, -span * 0.15), [, floor] = this.at(middle);
        return { eye: [eye.x, floor + span * 1.1 + 10, eye.z], look: [middle.x, floor, middle.z] };
    }

    private behindBall(): View {
        const { parts, stance, metresLeft, stage } = this._game, ball = parts.ball.spot;
        const putting = stance.club === "putter", zoom = stage === "swing" ? this.swingZoom : 1, near = zoom * (putting ? 0.63 : 1);
        const back = spotAlong(ball, stance.aim, -this.aimDistance * near);
        const eye = spotAlong(back, stance.aim + Math.PI / 2, this.aimSide * near);
        const ahead = (putting ? Math.min(metresLeft, 4) : 9) * zoom;
        return { eye: [eye.x, this.height(ball) + this.aimHeight * zoom * (putting ? 0.75 : 1), eye.z], look: this.at(spotAlong(ball, stance.aim, ahead)) };
    }

    private afterBall(): View {
        const { parts, stance } = this._game, { pos, vel, phase } = parts.ball.state;
        const way = Math.hypot(vel[0], vel[2]) > 0.5 ? Math.atan2(vel[0], -vel[2]) : stance.aim;
        const closer = phase === "flying" ? 1 : stance.club === "putter" ? 0.6 : 0.8;
        const back = spotAlong(parts.ball.spot, way, -this.chaseBack * closer), ahead = spotAlong(parts.ball.spot, way, 1);
        const up = Math.max(pos[1] + this.chaseUp * closer, this.height(back) + LOWEST);
        return { eye: [back.x, up, back.z], look: [ahead.x, pos[1], ahead.z] };
    }
}
