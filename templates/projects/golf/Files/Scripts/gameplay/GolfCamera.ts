import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { Vec, Vec3 } from "../core/Vec";
import { distance, Spot, spotAlong } from "../rules/surfaces";
import { GolfGame } from "./GolfGame";

interface View {
    eye: Vec3;
    look: Vec3;
}

/** Frames the game: over the hole, behind the ball, then after it. In the menu it stays where it was put in the editor. */
export class GolfCamera extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfCamera", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Moves this camera to the best view of each moment.",
    };

    /** Behind the ball while aiming: how far back and how high. Metres. */
    aimDistance = new NumberRange(4.8, 2, 15, 0.1);
    aimHeight = new NumberRange(2.4, 0.5, 8, 0.1);
    /** To the right of the line, as the golfer stands on its left. */
    aimSide = new NumberRange(0.8, -2, 3, 0.1);
    /** Behind a ball in the air. */
    chaseDistance = new NumberRange(9, 3, 30, 0.5);
    chaseHeight = new NumberRange(3, 1, 15, 0.5);
    /** The share of the fog that stays in the view from above. */
    mapFog = new NumberRange(0.25, 0, 1, 0.05);

    private _game!: GolfGame;
    private _home!: Vec3;
    private _eye: Vec3 = [0, 0, 0];
    private _look: Vec3 = [0, 0, 0];
    private _intro = 0;
    private _fog = 0;
    private _cut = false;

    constructor() {
        super("GolfCamera");
    }

    protected override onStart(): void {
        this._game = this.need(GolfGame);
        this._home = Vec.of(this.transform.worldPosition);
        this._fog = this.scene.sceneFog.density;
        this.own(() => { this.scene.sceneFog.density = this._fog; });
        this.own(this._game.onTurn.on(() => { this._cut = true; }));
        this.own(this._game.onIntro.on((share) => { this._intro = share; }));
        this.own(this._game.onMap.on((shown) => { this.scene.sceneFog.density = this._fog * (shown ? this.mapFog.value : 1); }));
    }

    protected override onUpdate(dt: number): void {
        // The course is read in the first frames.
        if (!this._game.target) return;
        const { stage } = this._game;
        if (stage === "menu") this._cut = true;
        const view = stage === "menu" ? this.fromHome() : this.view();
        const inFlight = stage === "flight";
        this._eye = Vec.lerp(this._eye, view.eye, this._cut ? 1 : Ease.follow(inFlight ? 3 : 4, dt));
        this._look = Vec.lerp(this._look, view.look, this._cut ? 1 : Ease.follow(inFlight ? 10 : 5, dt));
        this._cut = false;
        this.transform.setLocalPosition(...this._eye);
        this.transform.lookAt(this._look);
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
        const t = Ease.smooth(this._intro), middle = this.at(spotAlong(tee, line, length / 2));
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
        const { parts, stance, metresLeft } = this._game, ball = parts.ball.spot;
        const putting = stance.club === "putter", near = putting ? 0.63 : 1;
        const back = spotAlong(ball, stance.aim, -this.aimDistance.value * near);
        const eye = spotAlong(back, stance.aim + Math.PI / 2, this.aimSide.value * near);
        const ahead = putting ? Math.min(metresLeft, 4) : 9;
        return { eye: [eye.x, this.height(ball) + this.aimHeight.value * (putting ? 0.75 : 1), eye.z], look: this.at(spotAlong(ball, stance.aim, ahead)) };
    }

    private afterBall(): View {
        const { parts, stance } = this._game, { pos, vel, phase } = parts.ball.state;
        const way = Math.hypot(vel[0], vel[2]) > 0.5 ? Math.atan2(vel[0], -vel[2]) : stance.aim;
        const closer = phase === "flying" ? 1 : stance.club === "putter" ? 0.33 : 0.67;
        const back = spotAlong(parts.ball.spot, way, -this.chaseDistance.value * closer), ahead = spotAlong(parts.ball.spot, way, 2);
        const up = Math.max(pos[1] + this.chaseHeight.value * closer, this.height(back) + 1);
        return { eye: [back.x, up, back.z], look: [ahead.x, pos[1], ahead.z] };
    }
}
