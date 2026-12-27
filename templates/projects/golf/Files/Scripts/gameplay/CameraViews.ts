import { Smooth } from "omega-game-engine";
import { Vec, Vec3 } from "../core/Vec";
import { directionTo, distance, Spot, spotAlong } from "../rules/surfaces";
import type { GolfCamera } from "./GolfCamera";
import type { GolfGame } from "./GolfGame";

/** The camera stays at least this high over the ground and the water. Metres. */
export const LOWEST = 0.35;

/** Where the camera is, and the point it looks at. */
export interface View {
    eye: Vec3;
    look: Vec3;
}

/** The best place for the camera at each moment of the game. `GolfCamera` moves smoothly from one to the next. */
export class CameraViews {
    /** @param settings The camera, for the distances and heights set in its inspector. */
    constructor(private readonly game: GolfGame, private readonly settings: GolfCamera) { }

    /** On the golfer, from where the camera was put in the editor. */
    menu(eye: Vec3): View {
        return { eye, look: this.above(this.ball, 1) };
    }

    /** From high behind the flag down to the tee. `progress` goes from 0 to 1. */
    overTheHole(progress: number): View {
        const tee = this.ball, { cup } = this.game.target.field;
        const line = directionTo(tee, cup), length = distance(tee, cup);
        const highBehindFlag = this.above(spotAlong(tee, line, length + 40), 45);
        const behindTee = this.above(spotAlong(tee, line, -6), 3);
        const middle = this.above(spotAlong(tee, line, length / 2));
        const flag: Vec3 = [cup.x, middle[1], cup.z];
        const moved = Smooth.step(0, 1, progress);
        return {
            eye: Vec.lerp(highBehindFlag, behindTee, moved),
            look: Vec.lerp(middle, flag, (1 - moved) * 0.6),
        };
    }

    /** High above the ball, the marker and the flag, with all three in sight. */
    fromAbove(): View {
        const { parts, stance, target, metresLeft } = this.game;
        const ball = this.ball, marker = parts.marker.spot, { cup } = target.field;
        const middle: Spot = { x: (ball.x + marker.x + cup.x) / 3, z: (ball.z + marker.z + cup.z) / 3 };
        const width = Math.max(metresLeft, distance(ball, marker), 20);
        const look = this.above(middle);
        // A little back, so that the way to the flag is up on the screen.
        const eye = spotAlong(middle, stance.aim, -width * 0.15);
        return { eye: [eye.x, look[1] + width * 1.1 + 10, eye.z], look };
    }

    /** Behind the ball and a little to the right of the golfer, along the aim. */
    behindBall(): View {
        const { stance, metresLeft, stage } = this.game;
        const { aimDistance, aimSide, aimHeight, swingZoom } = this.settings;
        const ball = this.ball, putting = stance.club === "putter";
        const zoom = stage === "swing" ? swingZoom : 1;
        const nearer = zoom * (putting ? 0.63 : 1), lower = zoom * (putting ? 0.75 : 1);

        const behind = spotAlong(ball, stance.aim, -aimDistance * nearer);
        const eye = spotAlong(behind, stance.aim + Math.PI / 2, aimSide * nearer);
        const lookAhead = (putting ? Math.min(metresLeft, 4) : 9) * zoom;
        return {
            eye: [eye.x, this.height(ball) + aimHeight * lower, eye.z],
            look: this.above(spotAlong(ball, stance.aim, lookAhead)),
        };
    }

    /** Close behind the ball on its way, and where it stopped. */
    afterBall(): View {
        const { parts, stance } = this.game, { pos, vel, phase } = parts.ball.state;
        const isMoving = Math.hypot(vel[0], vel[2]) > 0.5;
        const way = isMoving ? Math.atan2(vel[0], -vel[2]) : stance.aim;
        const nearer = phase === "flying" ? 1 : stance.club === "putter" ? 0.6 : 0.8;
        const behind = spotAlong(this.ball, way, -this.settings.chaseBack * nearer);
        const ahead = spotAlong(this.ball, way, 1);
        // A ball in the water is at the bottom: the camera looks at the surface over it.
        const ballHeight = Math.max(pos[1], this.height(this.ball));
        const eyeHeight = Math.max(ballHeight + this.settings.chaseUp * nearer, this.height(behind) + LOWEST);
        return { eye: [behind.x, eyeHeight, behind.z], look: [ahead.x, ballHeight, ahead.z] };
    }

    /** How high the course is here: the ground, or the water over it. */
    height(spot: Spot): number {
        const ground = this.game.target.field.ground.height(spot.x, spot.z);
        const water = this.game.parts.hole.waterLevel(spot);
        return water === null ? ground : Math.max(ground, water);
    }

    private get ball(): Spot {
        return this.game.parts.ball.spot;
    }

    /** The point so many metres above a spot of the course. */
    private above(spot: Spot, metres = 0): Vec3 {
        return [spot.x, this.height(spot) + metres, spot.z];
    }
}
