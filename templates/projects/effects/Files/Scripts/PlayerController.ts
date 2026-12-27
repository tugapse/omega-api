import {
    Animator, Camera, ClassMetadata, ClassType, ColliderBehaviour, Input, PhysicsWorld, RaycastHit, RigidBodyBehaviour, RigidBodyType, ScriptBehaviour, TerrainBehaviour,
    header, range, tooltip, unit,
} from "omega-game-engine";
import { LedgeClimber } from "./LedgeClimber";

/** How long the jump clips take, in seconds: without physics, a jump is only the clip. With it, they are played as fast as the jump is. */
const JUMP_CLIP = 1.1;

/**
 * Third-person controller. It reads the project's actions (Window ▸ Input): "move"
 * walks, "sprint" runs and "jump" jumps, with the keyboard or a controller. A stick
 * pushed only a little walks slower. The camera is another script, PlayerCamera. The Animator's controller picks the
 * clips from the parameters set here: "speed" (negative: backwards), "jump" when
 * it leaves the ground, and "grounded", false while it is in the air. With
 * physics and a LedgeClimber on the same entity, it also grabs and climbs edges,
 * and goes up low ones it walks against.
 *
 * "move" goes by the camera (Move With Camera on): up walks away from it, down
 * towards it, left and right to its sides, and the character turns to where it walks.
 * Off, it goes by the character: up and down walk forward and back, the sides turn it.
 *
 * It moves in one of two ways, with the same actions, animations and camera:
 * - Use Physics off: the script writes the position, on the height of the
 *   terrain. The character goes through everything else.
 * - Use Physics on: the script gives the body a speed, and the physics moves
 *   it. Walls stop it, and it can jump onto things. It needs a dynamic Rigid
 *   Body and a Collider on this entity, whose origin is at the feet. Give the
 *   Collider a friction of 0, or it rubs on the walls it jumps against.
 *
 * With physics, a jump has its own pull down, stronger than the scene's gravity and
 * stronger still on the way down, worked out from Rise Time and Fall Time. Letting
 * go of the jump early makes it lower.
 *
 * The clips stay in place: here is what moves the character, up too.
 */
export class PlayerController extends ScriptBehaviour {

    static metadata: ClassMetadata = {
        name: "PlayerController",
        type: ClassType.EntityBehaviour,
        path: "Scripts",
        description: "Walks, runs and turns the character with the project's Input actions.",
    };

    @header("Movement")
    @tooltip("It goes by where the camera looks. Off: up and down walk forward and back, the sides turn")
    moveWithCamera = true;

    @range(0.5, 5, 0.1) @unit("m/s")
    walkSpeed = 3.3;

    @range(1, 10, 0.1) @unit("m/s") @tooltip("Speed while sprinting")
    runSpeed = 7;

    @range(0.5, 5, 0.1) @unit("m/s") @tooltip("Walking backwards, with Move With Camera off")
    backSpeed = 1.8;

    @range(30, 360, 5) @unit("°") @tooltip("Degrees per second while moving to a side, with Move With Camera off")
    turnSpeed = 150;

    @range(90, 1080, 10) @unit("°") @tooltip("Degrees per second at which it turns to where it walks, with Move With Camera on")
    faceSpeed = 540;

    @range(1, 30, 0.5) @unit("m/s²") @tooltip("How fast the character gets up to speed")
    acceleration = 8;

    @range(1, 30, 0.5) @unit("m/s²") @tooltip("How fast the character stops")
    deceleration = 12;

    @header("Physics")
    @tooltip("Moves with the Rigid Body: collides, falls and jumps. Off: only follows the terrain")
    usePhysics = false;

    @range(0.2, 5, 0.1) @unit("m") @tooltip("How high the feet get, with physics")
    jumpHeight = 1.5;

    @range(0.1, 1.5, 0.05) @unit("m") @tooltip("How high the shortest press gets, with physics. The same as Jump Height: every jump is a full one")
    shortJumpHeight = 0.5;

    @range(0.1, 1, 0.01) @unit("s") @tooltip("How long a full jump takes to get to the top, with physics")
    riseTime = 0.4;

    @range(0.1, 1, 0.01) @unit("s") @tooltip("How long it takes from the top back to the ground, with physics. Shorter: heavier")
    fallTime = 0.3;

    @range(5, 50, 1) @unit("m/s") @tooltip("The fastest it falls, with physics")
    maxFallSpeed = 20;

    @range(0, 15, 0.5) @unit("m/s²") @tooltip("How much it can change direction in the air, with physics")
    airAcceleration = 6;

    @range(0.02, 0.5, 0.01) @unit("m") @tooltip("How near the ground must be to walk and jump, with physics. Small: only slopes need some")
    groundDistance = 0.1;

    @header("Animation")
    @range(0.5, 10, 0.1) @unit("m/s") @tooltip("The speed the Run clip was made for: its legs go faster or slower with the character")
    runClipSpeed = 3.3;

    @range(0.5, 15, 0.1) @unit("m/s") @tooltip("The speed the Dash clip was made for")
    dashClipSpeed = 7;

    @range(0.5, 5, 0.1) @unit("m/s") @tooltip("The speed the Run Back clip was made for")
    backClipSpeed = 1.8;

    private _yaw = 0;
    /** The speed the character goes at now, easing towards the speed asked for. */
    private _speed = 0;
    private _animator?: Animator;
    private _terrain?: TerrainBehaviour;
    private _body?: RigidBodyBehaviour;
    /** The speed the legs push with on the ground, with physics; `_speed` is the one it gets. */
    private _walk = 0;
    /** Seconds since the last jump. */
    private _sinceJump = 1;
    /** Seconds since something held it up. */
    private _inAir = 0;
    /** The speed the player asks for. */
    private _target = 0;
    /** Seconds left of a jump asked for and not made yet. */
    private _jumpAsked = 0;
    /** Whether something holds it up. */
    private _standing = false;
    /** The upwards speed given to the body in the last step. */
    private _upSpeed = 0;
    /** How round the collider is underneath: a capsule's radius. */
    private _round = 0;
    /** On the way up from a jump, not from a slope or a push: letting go of the button cuts it short. */
    private _jumping = false;
    /** The speed of what it stands on: a platform that moves takes it along. */
    private _carry = [0, 0, 0];
    private _ledge?: LedgeClimber;
    /** Where the player asks to go, in the world, for the edges. */
    private _wishX = 0;
    private _wishZ = 0;

    override initialize(): boolean {
        const ok = super.initialize();
        this._animator = this.parent.getBehaviour(Animator);
        if (this._animator) this._animator.inPlace = true;
        const scene = this.parent.scene;
        for (const entity of scene?.objects ?? []) {
            const terrain = entity.getBehaviour(TerrainBehaviour);
            if (terrain) { this._terrain = terrain; break; }
        }
        return ok;
    }

    protected override onStart(): void {
        this._body = this.parent.getBehaviour(RigidBodyBehaviour);
        this._ledge = this.parent.getBehaviour(LedgeClimber);
        const shape = this.parent.getBehaviour(ColliderBehaviour)?.shape;
        this._round = shape?.type === "capsule" || shape?.type === "sphere" ? shape.radius : 0;
        // Upright: physics only turns it around the vertical axis.
        this._body?.freeze([false, false, false], [true, false, true]);
        const body = this._body;
        const world = PhysicsWorld.main;
        if (body && world) this.own(world.onBeforeStep((dt) => this.beforeStep(body, dt)));
        if (this.usePhysics && !this._body) console.error("PlayerController: Use Physics needs a Rigid Body on the same entity.");
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        const { turn, target } = this.moveWithCamera ? this.byCamera(elapsed) : this.byCharacter();
        if (this.usePhysics && this._body) this.movePhysics(this._body, turn, target, elapsed);
        else this.moveDirect(turn, target, elapsed);
        this.animate(this._speed, turn);
    }

    // ---- What the player asks for: degrees per second to turn, and the speed to go at ----

    private byCharacter(): { turn: number; target: number } {
        const move = Input.getVector2("move");
        // Walking and turning are two things here: both at once are full, not shared as on a diagonal.
        const full = Math.hypot(move.x, move.y) / (Math.max(Math.abs(move.x), Math.abs(move.y)) || 1);
        const forward = -move.y * full;
        const [dirX, dirZ] = this.direction();
        [this._wishX, this._wishZ] = [dirX * forward, dirZ * forward];
        return {
            turn: -move.x * full * this.turnSpeed,
            target: forward * (forward < 0 ? this.backSpeed : this.forwardSpeed()),
        };
    }

    private byCamera(dt: number): { turn: number; target: number } {
        const move = Input.getVector2("move");
        const away = -move.y;
        const left = -move.x;
        [this._wishX, this._wishZ] = [0, 0];
        const camera = this.scene.getEntities(Camera).find((c) => c.isMain);
        if (!camera || (!away && !left)) return { turn: 0, target: 0 };
        const [x, , z] = camera.transform.forward;
        const wanted = Math.atan2(x, z) + Math.atan2(left, away);
        [this._wishX, this._wishZ] = [Math.sin(wanted), Math.cos(wanted)];
        const missing = wanted - (this._yaw * Math.PI) / 180;
        // The shortest way round, slower at the end so that it does not go past.
        const angle = (Math.atan2(Math.sin(missing), Math.cos(missing)) * 180) / Math.PI;
        const turn = angle * Math.min(12, 1 / dt);
        return {
            turn: Math.max(-this.faceSpeed, Math.min(this.faceSpeed, turn)),
            // It turns round before it sets off, instead of running in a circle.
            target: this.forwardSpeed() * Math.min(1, Math.hypot(away, left)) * Math.max(0, Math.cos(missing)),
        };
    }

    private forwardSpeed(): number {
        return Input.isActionDown("sprint") ? this.runSpeed : this.walkSpeed;
    }

    /** Where the character faces, on the ground plane. */
    private direction(): [number, number] {
        const rad = (this._yaw * Math.PI) / 180;
        return [Math.sin(rad), Math.cos(rad)];
    }

    /** Eases from a speed towards the speed asked for: faster when speeding up than when stopping. */
    private ease(speed: number, target: number, dt: number): number {
        const step = (Math.abs(target) > Math.abs(speed) ? this.acceleration : this.deceleration) * dt;
        return speed + Math.max(-step, Math.min(step, target - speed));
    }

    // ---- Without physics: the script writes the position ----

    private moveDirect(turn: number, target: number, dt: number): void {
        this._sinceJump += dt;
        this._animator?.set("grounded", this._sinceJump > JUMP_CLIP);
        this._yaw += turn * dt;
        this._speed = this.ease(this._speed, target, dt);
        const [dirX, dirZ] = this.direction();
        const p = this.transform.worldPosition;
        const x = p[0] + dirX * this._speed * dt;
        const z = p[2] + dirZ * this._speed * dt;
        const y = this._terrain?.heightAt(x, z) ?? p[1];
        this.transform.setWorldPosition(x, y, z);
        this.transform.setLocalRotation(0, this._yaw, 0);
        // A body on the entity would pull it back, and keep on falling: it is taken along, still.
        this._body?.teleport(this.transform.worldPosition);
        this._body?.setLinearVelocity([0, 0, 0]);
        this._body?.setAngularVelocity([0, 0, 0]);
    }

    // ---- With physics: the script gives the body a speed ----

    /** Every frame: turns, notes what the player asks for, and tells the animation what the body is doing. */
    private movePhysics(body: RigidBodyBehaviour, turn: number, target: number, dt: number): void {
        this._target = target;
        // Remembered for a moment, so that pressing just before landing counts.
        this._jumpAsked = Input.isActionPressed("jump") ? 0.1 : this._jumpAsked - dt;

        // The body turns, and its collider with it. Where it faces now is what the physics says.
        if (!this._ledge?.busy) body.setAngularVelocity([0, (turn * Math.PI) / 180, 0]);
        const [qx, qy, qz, qw] = this.transform.worldRotationQuat;
        this._yaw = (Math.atan2(2 * (qx * qz + qw * qy), 1 - 2 * (qx * qx + qy * qy)) * 180) / Math.PI;

        // The speed it really has, for the animation: none against a wall. Eased, so the bump of a landing does not show.
        const [dirX, dirZ] = this.direction();
        const velocity = body.getLinearVelocity();
        if (this._ledge?.busy) this._speed = 0;
        else this._speed += ((velocity[0] - this._carry[0]) * dirX + (velocity[2] - this._carry[2]) * dirZ - this._speed) * (1 - Math.exp(-15 * dt));

        // A bump, or a step down, is not a fall.
        this._inAir = this._standing ? 0 : this._inAir + dt;
        this._animator?.set("grounded", this._sinceJump > 0.2 && this._inAir < 0.15);
    }

    /** Before every step of the physics, always as long as the last: sets the speed the body goes at. */
    private beforeStep(body: RigidBodyBehaviour, dt: number): void {
        if (!this.usePhysics) return;
        this._sinceJump += dt;
        const now = body.getLinearVelocity();
        const gravity = (PhysicsWorld.main?.gravity[1] ?? -9.81) * body.gravityScale;
        // Gravity did not speed it up in the last step: something holds it. The ground being near is not enough.
        const held = now[1] - this._upSpeed > (gravity * dt) / 2;
        const ground = this.ground() ?? (held ? this.edge() : null);
        this._standing = !!ground && held;
        this._carry = this.carried(ground);
        if (this.holdsEdge(body, dt)) return;
        const [dirX, dirZ] = this.direction();
        let [x, y, z] = now;

        if (ground && this._jumpAsked > 0) {
            this._jumping = false;
            // Up from the speed it really has: pushed against a wall, it would rub on it and jump less.
            const pull = this.pull(1);
            // Half a step's worth more: the speed changes in steps, and it would not get all the way up.
            y = Math.sqrt(2 * pull * this.jumpHeight) + (pull * dt) / 2;
            // From a platform on its way up, or down, it jumps as high over it.
            y += this._carry[1] - (pull + gravity) * dt;
            this._jumping = true;
            this._jumpAsked = 0;
            this._sinceJump = 0;
            this._standing = false;
            this._animator?.set("grounded", false);
            this._animator?.trigger("jump");
        } else if (ground) {
            this._jumping = false;
            this._walk = this.ease(this._walk, this._target, dt);
            const [walkX, walkZ] = [dirX * this._walk, dirZ * this._walk];
            x = walkX + this._carry[0];
            z = walkZ + this._carry[2];
            // Along the slope, so it neither takes off uphill nor slides down. Until it touches, it goes on falling.
            if (held) y = this._carry[1] - (ground.normal[0] * walkX + ground.normal[2] * walkZ) / ground.normal[1];
            else y = this.fall(y, gravity, dt);
        } else {
            // In the air it keeps the speed it has, and the player only pushes a little: a wall is not held on to.
            const missingX = dirX * this._target - x;
            const missingZ = dirZ * this._target - z;
            const missing = Math.hypot(missingX, missingZ);
            const part = Math.min(1, (this.airAcceleration * dt) / (missing || 1));
            x += missingX * part;
            z += missingZ * part;
            this._walk = x * dirX + z * dirZ;
            // Held by something too steep to stand on: it slides down as anything would, not pinned by the stronger pull.
            if (!held) y = this.fall(this.rising(y, gravity, dt), gravity, dt);
        }
        this._upSpeed = y;
        body.setLinearVelocity([x, y, z]);
    }

    /** The upwards speed in the air, before a step that adds the scene's gravity: what is missing from the character's own. */
    private fall(up: number, gravity: number, dt: number): number {
        if (up <= 0) this._jumping = false;
        return Math.max(-this.maxFallSpeed - gravity * dt, up - (this.pull(up) + gravity) * dt);
    }

    /** The upwards speed of a jump that rubs on a wall: as if it did not, or running at a wall would jump lower. A ceiling does stop it. */
    private rising(up: number, gravity: number, dt: number): number {
        const free = this._upSpeed + gravity * dt;
        return this._jumping && up > free / 3 ? Math.max(up, free) : up;
    }

    /** How strongly the character is pulled down, in m/s², at an upwards speed: what makes a jump take its times. */
    private pull(up: number): number {
        const time = up > 0 ? this.riseTime : this.fallTime;
        const pull = (2 * this.jumpHeight) / (time * time);
        const short = this._jumping && up > 0 && !Input.isActionDown("jump");
        return short ? pull * Math.max(1, this.jumpHeight / this.shortJumpHeight) : pull;
    }

    /** In the air an edge may take it, and on the ground a low one it walks against: then the LedgeClimber moves it. */
    private holdsEdge(body: RigidBodyBehaviour, dt: number): boolean {
        const ledge = this._ledge;
        if (!ledge) return false;
        const wish = { x: this._wishX, z: this._wishZ, jump: this._jumpAsked > 0 };
        if (this._standing && !ledge.busy && !ledge.startStep(wish)) return false;
        const held = ledge.busy;
        if (!ledge.step(body, dt, wish)) return false;
        // Held, or just up: it starts again from standing still, and the jump that climbed does not also jump again.
        if (held) this._jumpAsked = 0;
        this._standing = !ledge.busy;
        this._walk = ledge.leaving;
        // It walks on from a step: told now, or it would stand still for a moment first.
        if (this._walk > 0) this._animator?.set("speed", (this._speed = this._walk));
        this._upSpeed = 0;
        this._jumping = false;
        this._sinceJump = 1;
        return true;
    }

    /** What the character stands on, or null in the air. The ray starts inside it, and ignores its own collider. */
    private ground(): RaycastHit | null {
        // Just jumped: the ground is still near, but no longer holds it.
        if (this._sinceJump < 0.2) return null;
        const inside = 0.5;
        const [x, y, z] = this.transform.worldPosition;
        const hit = PhysicsWorld.main?.raycast([x, y + inside, z], [0, -1, 0], inside + this.groundDistance + this._round, true, this.parent);
        // Too steep to stand on: it slides down.
        if (!hit || hit.normal[1] <= 0.6) return null;
        // A round collider touches a slope with its side: the feet, under its middle, stay a little over it.
        const over = this._round * (1 / hit.normal[1] - 1);
        return hit.distance <= inside + this.groundDistance + over ? hit : null;
    }

    /** The speed of the ground, when it is something that moves by itself. */
    private carried(ground: RaycastHit | null): number[] {
        const body = ground?.entity.getBehaviour(RigidBodyBehaviour);
        return body?.bodyType === RigidBodyType.Kinematic ? [...body.getLinearVelocity()] : [0, 0, 0];
    }

    /** What holds it when its middle is already past an edge: the ground a little to its sides. */
    private edge(): RaycastHit | null {
        if (this._sinceJump < 0.2) return null;
        const inside = 0.5;
        const side = this._round * 0.7;
        const [x, y, z] = this.transform.worldPosition;
        for (const [dx, dz] of [[side, 0], [-side, 0], [0, side], [0, -side]]) {
            const hit = PhysicsWorld.main?.raycast([x + dx, y + inside, z + dz], [0, -1, 0], inside + this.groundDistance, true, this.parent);
            // At no distance, the ray started inside a wall.
            if (hit && hit.distance > 0.01 && hit.normal[1] > 0.6) return hit;
        }
        return null;
    }

    // ---- The same for both ----

    /**
     * Tells the Animator's controller how fast the character goes and where
     * it turns; its transitions pick the clips.
     */
    private animate(speed: number, turn: number): void {
        const anim = this._animator;
        if (!anim) return;
        anim.set("speed", speed);
        if (this._ledge?.busy) {
            anim.speed = this._ledge.pace;
            return;
        }
        anim.set("tLeft", turn > 60);
        anim.set("tRight", turn < -60);
        anim.speed = this.pace(anim.state, speed);
        // With physics it jumps only from the ground: beforeStep() tells.
        if (this.usePhysics && this._body) return;
        if (Input.isActionPressed("jump") && this._sinceJump > JUMP_CLIP) {
            this._sinceJump = 0;
            anim.set("grounded", false);
            anim.trigger("jump");
        }
    }

    /** How fast to play the clip of a state, so that the feet do not slide on the ground. */
    private pace(state: string | null | undefined, speed: number): number {
        if (state?.startsWith("Jump")) return this.usePhysics && this._body ? JUMP_CLIP / (this.riseTime + this.fallTime) : 1;
        const made = state === "Run" ? this.runClipSpeed : state === "Dash" ? this.dashClipSpeed : state === "Run Back" ? this.backClipSpeed : 0;
        return made > 0 ? Math.max(0.6, Math.min(1.5, Math.abs(speed) / made)) : 1;
    }
}
