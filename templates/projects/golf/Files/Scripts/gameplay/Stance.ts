import { Signal } from "omega-game-engine";
import { ClubId, clubOf, CLUBS, lieFactor, REACH, shotFor, suggestClub } from "../rules/clubs";
import type { Shot } from "../rules/ballFlight";
import { POWER_MARKS, restingSpot } from "../rules/powerMarks";
import { directionTo, distance, Ground, Spot, Surface } from "../rules/surfaces";
import type { Swing } from "../rules/swing";
import type { GolfGame } from "./GolfGame";

/** How the player stands to the ball: the club, the aim and how far back the club is. The golfer and the marker follow it. */
export class Stance {
    /** The club, the aim or the power changed. */
    readonly onChange = new Signal();
    private _club: ClubId = "driver";
    private _aim = 0;
    private _power: number | null = null;
    private _reach: Spot[] = [];

    constructor(private readonly game: GolfGame) { }

    get club(): ClubId {
        return this._club;
    }

    /** Radians from -z, positive to the right. */
    get aim(): number {
        return this._aim;
    }

    /** The share of the backswing, or null with the club at rest. */
    get power(): number | null {
        return this._power;
    }

    /** Where the ball should stop with each of the marked powers. */
    get reach(): readonly Spot[] {
        return this._reach;
    }

    /** Aims at the flag, or down the fairway when it is too far, with a club for the distance. */
    suggest(): void {
        const ball = this.ball, { field } = this.game.target;
        // The range is all tee, but there is no need for the driver there.
        const isRange = this.game.parts.hole.targets.length > 0;
        const club = suggestClub(distance(ball, field.cup), isRange ? "fairway" : this.lie);
        this.take(club, directionTo(ball, this.goal()));
    }

    /** The flag, or a point of the fairway when the flag is too far from the tee. */
    private goal(): Spot {
        const ball = this.ball, { field, fairway } = this.game.target;
        const tooFar = this.lie === "tee" && distance(ball, field.cup) > REACH.driver;
        const farPoint = fairway.find((point) => distance(point, ball) > REACH.driver * 0.75);
        return tooFar && farPoint ? farPoint : field.cup;
    }

    take(club: ClubId, aim: number): void {
        this._club = club;
        this._aim = aim;
        this._power = null;
        this.update();
    }

    turn(angle: number): void {
        this._aim += angle;
        this.update();
    }

    changeClub(step: number): void {
        const current = CLUBS.findIndex((club) => club.id === this._club);
        const next = (current + step + CLUBS.length) % CLUBS.length;
        this.take(CLUBS[next].id, this._aim);
    }

    takeBack(share: number | null): void {
        this._power = share;
        const { golfer } = this.game.parts;
        if (share === null) golfer.rest();
        else golfer.takeBack(share);
        this.mark();
    }

    /** The shot of a swing from here. A poor lie takes speed from it. */
    shotOf(swing: Swing): Shot {
        const shot = shotFor(clubOf(this._club), swing.power, this._aim, swing.curve);
        shot.speed *= lieFactor(this.lie, this._club);
        return shot;
    }

    private get ball(): Spot {
        return this.game.parts.ball.spot;
    }

    private get ground(): Ground {
        return this.game.target.field.ground;
    }

    /** What the ball is on. */
    private get lie(): Surface {
        return this.ground.surface(this.ball.x, this.ball.z);
    }

    /** The club or the aim changed. */
    private update(): void {
        this._reach = POWER_MARKS.map((power) => this.endOf(power));
        // The feet stay put during the backswing.
        if (this._power === null) this.game.parts.golfer.address(this.ball, this._aim, this._club, this.ground);
        this.mark();
    }

    /** Puts the marker where the ball should stop: with the power so far, or with all of it. */
    private mark(): void {
        const fullPower = this._reach[this._reach.length - 1];
        const end = this._power === null ? fullPower : this.endOf(this._power);
        this.game.parts.marker.point(this.ground, this.ball, end, this._club === "putter");
        this.onChange.emit();
    }

    private endOf(power: number): Spot {
        return restingSpot(this.ground, this.ball, this._club, this._aim, power, (p) => this.shotOf({ power: p, curve: 0 }));
    }
}
