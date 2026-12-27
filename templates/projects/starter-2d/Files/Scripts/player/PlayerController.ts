import {
    ClassMetadata, ClassType, entity, header, hidden, Input, ParticleSystemBehaviour, range, Resources, RigidBodyBehaviour, SceneEntity, ScriptBehaviour,
    Signal, SpriteAnimatorBehaviour, SpriteRendererBehaviour, tooltip, unit,
} from "omega-game-engine";
import { Level } from "../level/Level";
import { MovingPlatform } from "../level/MovingPlatform";
import { GroundSensor } from "./GroundSensor";

/** Moves a value towards another, by `step` at most. */
const approach = (value: number, target: number, step: number) =>
    value < target ? Math.min(target, value + step) : Math.max(target, value - step);

/**
 * Runs and jumps. The controls are the project's Input actions
 * (Window ▸ Input): "move", "run" and "jump".
 *
 * A jump is higher the longer the button is held. It also counts just after
 * leaving an edge, and when pressed just before landing.
 *
 * It moves the entity's Rigid Body, which needs a capsule Collider and a
 * Gravity Scale of 0: the gravity is here. It turns the sprite to the side it
 * runs to, and plays the clips "idle", "run" and "jump" of the Sprite Animator.
 */
export class PlayerController extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PlayerController", type: ClassType.EntityBehaviour, path: "Starter/Player",
        description: "Runs and jumps with the project's Input actions, on a rigid body.",
    };

    @header("Running")
    @range(1, 20)
    @unit("m/s")
    walkSpeed = 6;

    @tooltip("With the run button held.")
    @range(1, 20)
    @unit("m/s")
    runSpeed = 9.5;

    @range(5, 100)
    @unit("m/s²")
    acceleration = 32;

    @tooltip("Stopping, and turning round.")
    @range(5, 100)
    @unit("m/s²")
    braking = 45;

    @tooltip("Speeding up and braking in the air.")
    @range(5, 100)
    @unit("m/s²")
    airControl = 22;

    @header("Jumping")
    @tooltip("How fast it leaves the ground.")
    @range(1, 30)
    @unit("m/s")
    jumpSpeed = 18.3;

    @tooltip("Gravity on the way up, with the button held. Lower jumps higher.")
    @range(5, 150)
    @unit("m/s²")
    risingGravity = 40;

    @tooltip("Gravity on the way up, once the button is let go. Higher cuts the jump shorter.")
    @range(5, 150)
    @unit("m/s²")
    cutGravity = 120;

    @tooltip("Gravity on the way down.")
    @range(5, 150)
    @unit("m/s²")
    fallingGravity = 75;

    @range(5, 50)
    @unit("m/s")
    maxFallSpeed = 22;

    @tooltip("A jump still counts this long after leaving an edge.")
    @unit("s")
    edgeTime = 0.1;

    @tooltip("A jump pressed this long before landing happens on landing.")
    @unit("s")
    earlyTime = 0.12;

    @header("Size")
    @tooltip("From the entity's position down to the bottom of its collider.")
    @unit("m")
    feet = 0.5;

    @tooltip("From the entity's position to the side of its collider.")
    @unit("m")
    halfWidth = 0.4;

    @header("Effects")
    @tooltip("The dust under the feet, when it jumps and when it lands. Can be empty.")
    @entity(ParticleSystemBehaviour) dust: SceneEntity | null = null;

    @hidden readonly onJump = new Signal<void>();
    @hidden readonly onLand = new Signal<void>();
    /** Its head hit an entity. */
    @hidden readonly onBump = new Signal<SceneEntity>();

    private _body!: RigidBodyBehaviour;
    private _sensor!: GroundSensor;
    private _speed = 0;
    /** On the way up, so the floor it just left does not hold it. */
    private _jumping = false;
    /** Something threw it up: its height does not depend on the button. */
    private _launched = false;
    /** The press that closed a menu is not also a jump. */
    private _mustRelease = false;
    private _sinceGround = 0;
    private _sincePress = Infinity;

    protected override onStart(): void {
        this._body = this.parent.getBehaviour(RigidBodyBehaviour)!;
        this._sensor = new GroundSensor(this.parent, this.feet, this.halfWidth);
        // The keys work from the start, without a click on the game.
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    get onGround(): boolean {
        return this._sinceGround === 0;
    }

    /** On the way up. */
    get climbing(): boolean {
        return this._jumping;
    }

    /** Throws it up, and to a side when `across` is given. */
    launch(up: number, across = this._speed): void {
        this._jumping = this._launched = true;
        this._speed = across;
        this._sinceGround = Infinity;
        this._body.setLinearVelocity([across, up, 0]);
    }

    /** Puts it somewhere, standing still. */
    placeAt(x: number, y: number): void {
        this._speed = 0;
        this._body.teleport([x, y, this.transform.worldPosition[2]]);
        this._body.setLinearVelocity([0, 0, 0]);
    }

    override update(dt: number): void {
        const level = this.need(Level), canMove = level.playing;
        if (!canMove) this._mustRelease = true;
        else if (!Input.isActionDown("jump")) this._mustRelease = false;
        if (level.stage === "pause") return;

        let up = this._body.getLinearVelocity()[1];
        if (this._jumping) this.feelAbove();
        if (up <= 0) this._jumping = this._launched = false;
        const floor = this._jumping ? null : this._sensor.floor();
        // It was in the air for a moment, not just over a bump.
        if (floor && this._sinceGround > 0.1) this.land();
        this._sinceGround = floor ? 0 : this._sinceGround + dt;
        const isPressed = canMove && !this._mustRelease && Input.isActionPressed("jump");
        this._sincePress = isPressed ? 0 : this._sincePress + dt;

        const move = canMove ? Input.getAxis("move") : 0;
        this._speed = this.speedAfter(dt, move, !!floor);
        const [rideX, rideY] = floor?.entity.getBehaviour(MovingPlatform)?.velocity ?? [0, 0];
        if (this._sincePress <= this.earlyTime && this._sinceGround <= this.edgeTime && !this._jumping) up = this.jump();
        // On the floor it goes along the slope, and closes the space left under it.
        else if (floor) up = this._speed * floor.slope - floor.gap * 20 + rideY;
        else up = Math.max(-this.maxFallSpeed, up - this.gravity(up) * dt);

        this._body.setLinearVelocity([this._speed + rideX, up, 0]);
        this.animate(move, !floor || this._jumping ? "jump" : Math.abs(this._speed) > 0.3 ? "run" : "idle");
    }

    private feelAbove(): void {
        const above = this._sensor.above();
        if (above) this.onBump.emit(above);
    }

    /** The speed across after this frame. */
    private speedAfter(dt: number, move: number, onGround: boolean): number {
        const top = Input.isActionDown("run") ? this.runSpeed : this.walkSpeed, target = move * top;
        const isBraking = Math.abs(target) < Math.abs(this._speed) || target * this._speed < 0;
        const rate = !onGround ? this.airControl : isBraking ? this.braking : this.acceleration;
        const speed = approach(this._speed, target, rate * dt);
        return speed !== 0 && this._sensor.wallAt(Math.sign(speed)) ? 0 : speed;
    }

    private gravity(up: number): number {
        if (up <= 0) return this.fallingGravity;
        return this._launched || (this._jumping && Input.isActionDown("jump")) ? this.risingGravity : this.cutGravity;
    }

    /** Leaves the ground, and gives the speed it does it with. */
    private jump(): number {
        this._jumping = true;
        this._sincePress = Infinity;
        this._sinceGround = Infinity;
        this.raiseDust();
        this.onJump.emit();
        return this.jumpSpeed;
    }

    private land(): void {
        this.raiseDust();
        this.onLand.emit();
    }

    private animate(move: number, clip: string): void {
        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite && move !== 0) sprite.flipX = move < 0;
        this.parent.getBehaviour(SpriteAnimatorBehaviour)?.play(clip);
    }

    private raiseDust(): void {
        const [x, y, z] = this.transform.worldPosition;
        this.dust?.getBehaviour(ParticleSystemBehaviour)?.emit(8, { origin: [x, y - this.feet, z] });
    }
}
