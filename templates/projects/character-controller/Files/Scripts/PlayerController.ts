import {
    Animator, Camera, ClassMetadata, ClassType, ColliderBehaviour, Keybord, PhysicsWorld, RaycastHit, RigidBodyBehaviour, ScriptBehaviour, TerrainBehaviour,
    header, range, tooltip, unit,
} from "omega-game-engine";
import { LedgeClimber } from "./LedgeClimber";

/** How long the jump clips take, in seconds: without physics, a jump is only the clip. */
const JUMP_CLIP = 1.1;

/**
 * Third-person controller: W/A/S/D walk, Shift runs, Space jumps. The camera is
 * another script, PlayerCamera. The Animator's controller picks the
 * clips from the parameters set here: "speed" (negative: backwards), "jump" when
 * it leaves the ground, and "grounded", false while it is in the air. With
 * physics and a LedgeClimber on the same entity, it also grabs and climbs edges.
 *
 * The keys go by the camera (Move With Camera on): W walks away from it, S
 * towards it, A and D to its sides, and the character turns to where it walks.
 * Off, they go by the character: W/S walk forward and back, A/D turn it.
 *
 * It moves in one of two ways, with the same keys, animations and camera:
 * - Use Physics off: the script writes the position, on the height of the
 *   terrain. The character goes through everything else.
 * - Use Physics on: the script gives the body a speed, and the physics moves
 *   it. Walls stop it, and it can jump onto things. It needs a dynamic Rigid
 *   Body and a Collider on this entity, whose origin is at the feet. Give the
 *   Collider a friction of 0, or it rubs on the walls it jumps against.
 *
 * The clips stay in place: here is what moves the character, up too.
 */
export class PlayerController extends ScriptBehaviour {

    static metadata: ClassMetadata = {
        name: "PlayerController",
        type: ClassType.EntityBehaviour,
        path: "Scripts",
        description: "Walks, runs and turns the character with the keyboard.",
    };

    @header("Movement")
    @tooltip("The keys go by where the camera looks. Off: W/S walk forward and back, A/D turn")
    moveWithCamera = true;

    @range(0.5, 5, 0.1) @unit("m/s")
    walkSpeed = 3.3;

    @range(1, 10, 0.1) @unit("m/s") @tooltip("Speed while Shift is held")
    runSpeed = 7;

    @range(0.5, 5, 0.1) @unit("m/s") @tooltip("Walking backwards, with Move With Camera off")
    backSpeed = 1.8;

    @range(30, 360, 5) @unit("°") @tooltip("Degrees per second while A or D is held, with Move With Camera off")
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

    private yaw = 0;
    /** The speed the character goes at now, easing towards the keys' speed. */
    private speed = 0;
    private animator?: Animator;
    private terrain?: TerrainBehaviour;
    private body?: RigidBodyBehaviour;
    /** The speed the legs push with on the ground, with physics; `speed` is the one it gets. */
    private walk = 0;
    /** Seconds since the last jump. */
    private sinceJump = 1;
    /** Seconds since something held it up. */
    private inAir = 0;
    /** The speed the keys ask for. */
    private target = 0;
    /** Seconds left of a jump asked for and not made yet. */
    private jumpAsked = 0;
    /** Whether something holds it up. */
    private standing = false;
    /** The upwards speed given to the body in the last step. */
    private upSpeed = 0;
    /** How round the collider is underneath: a capsule's radius. */
    private round = 0;
    private ledge?: LedgeClimber;
    /** Where the keys ask to go, in the world, for the edges. */
    private wishX = 0;
    private wishZ = 0;

    constructor() {
        super();
        this._className = "PlayerController";
        this._serializationIgnoreKeys.push("yaw", "speed", "animator", "terrain", "body", "walk", "sinceJump", "inAir", "target", "jumpAsked", "standing", "upSpeed", "round", "ledge", "wishX", "wishZ");
    }

    override initialize(): boolean {
        const ok = super.initialize();
        this.animator = this.parent.getBehaviour(Animator);
        if (this.animator) this.animator.inPlace = true;
        const scene = this.parent.scene;
        for (const entity of scene?.objects ?? []) {
            const terrain = entity.getBehaviour(TerrainBehaviour);
            if (terrain) { this.terrain = terrain; break; }
        }
        return ok;
    }

    protected override onStart(): void {
        this.body = this.parent.getBehaviour(RigidBodyBehaviour);
        this.ledge = this.parent.getBehaviour(LedgeClimber);
        const shape = this.parent.getBehaviour(ColliderBehaviour)?.shape;
        this.round = shape?.type === "capsule" || shape?.type === "sphere" ? shape.radius : 0;
        // Upright: physics only turns it around the vertical axis.
        this.body?.freeze([false, false, false], [true, false, true]);
        const body = this.body;
        const world = PhysicsWorld.main;
        if (body && world) this.own(world.onBeforeStep((dt) => this.beforeStep(body, dt)));
        if (this.usePhysics && !this.body) console.error("PlayerController: Use Physics needs a Rigid Body on the same entity.");
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        const { turn, target } = this.moveWithCamera ? this.byCamera(elapsed) : this.byCharacter();
        if (this.usePhysics && this.body) this.movePhysics(this.body, turn, target, elapsed);
        else this.moveDirect(turn, target, elapsed);
        this.animate(this.speed, turn);
    }

    // ---- What the keys ask for: degrees per second to turn, and the speed to go at ----

    private byCharacter(): { turn: number; target: number } {
        const forward = this.held("w") - this.held("s");
        const [dirX, dirZ] = this.direction();
        [this.wishX, this.wishZ] = [dirX * forward, dirZ * forward];
        return {
            turn: (this.held("a") - this.held("d")) * this.turnSpeed,
            target: forward < 0 ? -this.backSpeed : forward * this.forwardSpeed(),
        };
    }

    private byCamera(dt: number): { turn: number; target: number } {
        const away = this.held("w") - this.held("s");
        const left = this.held("a") - this.held("d");
        [this.wishX, this.wishZ] = [0, 0];
        const camera = this.scene.getEntities(Camera).find((c) => c.isMain);
        if (!camera || (!away && !left)) return { turn: 0, target: 0 };
        const [x, , z] = camera.transform.forward;
        const wanted = Math.atan2(x, z) + Math.atan2(left, away);
        [this.wishX, this.wishZ] = [Math.sin(wanted), Math.cos(wanted)];
        const missing = wanted - (this.yaw * Math.PI) / 180;
        // The shortest way round, slower at the end so that it does not go past.
        const angle = (Math.atan2(Math.sin(missing), Math.cos(missing)) * 180) / Math.PI;
        const turn = angle * Math.min(12, 1 / dt);
        return {
            turn: Math.max(-this.faceSpeed, Math.min(this.faceSpeed, turn)),
            // It turns round before it sets off, instead of running in a circle.
            target: this.forwardSpeed() * Math.max(0, Math.cos(missing)),
        };
    }

    private forwardSpeed(): number {
        return Keybord.isKeyDown("shift") ? this.runSpeed : this.walkSpeed;
    }

    private held(key: string): number {
        return Keybord.isKeyDown(key) ? 1 : 0;
    }

    /** Where the character faces, on the ground plane. */
    private direction(): [number, number] {
        const rad = (this.yaw * Math.PI) / 180;
        return [Math.sin(rad), Math.cos(rad)];
    }

    /** Eases from a speed towards the keys' speed: faster when speeding up than when stopping. */
    private ease(speed: number, target: number, dt: number): number {
        const step = (Math.abs(target) > Math.abs(speed) ? this.acceleration : this.deceleration) * dt;
        return speed + Math.max(-step, Math.min(step, target - speed));
    }

    // ---- Without physics: the script writes the position ----

    private moveDirect(turn: number, target: number, dt: number): void {
        this.sinceJump += dt;
        this.animator?.set("grounded", this.sinceJump > JUMP_CLIP);
        this.yaw += turn * dt;
        this.speed = this.ease(this.speed, target, dt);
        const [dirX, dirZ] = this.direction();
        const p = this.transform.worldPosition;
        const x = p[0] + dirX * this.speed * dt;
        const z = p[2] + dirZ * this.speed * dt;
        const y = this.terrain?.heightAt(x, z) ?? p[1];
        this.transform.setWorldPosition(x, y, z);
        this.transform.setLocalRotation(0, this.yaw, 0);
        // A body on the entity would pull it back, and keep on falling: it is taken along, still.
        this.body?.teleport(this.transform.worldPosition);
        this.body?.setLinearVelocity([0, 0, 0]);
        this.body?.setAngularVelocity([0, 0, 0]);
    }

    // ---- With physics: the script gives the body a speed ----

    /** Every frame: turns, notes what the keys ask for, and tells the animation what the body is doing. */
    private movePhysics(body: RigidBodyBehaviour, turn: number, target: number, dt: number): void {
        this.target = target;
        // Remembered for a moment, so that pressing just before landing counts.
        this.jumpAsked = Keybord.isKeyPressed(" ") ? 0.1 : this.jumpAsked - dt;

        // The body turns, and its collider with it. Where it faces now is what the physics says.
        if (!this.ledge?.busy) body.setAngularVelocity([0, (turn * Math.PI) / 180, 0]);
        const [qx, qy, qz, qw] = this.transform.worldRotationQuat;
        this.yaw = (Math.atan2(2 * (qx * qz + qw * qy), 1 - 2 * (qx * qx + qy * qy)) * 180) / Math.PI;

        // The speed it really has, for the animation: none against a wall. Eased, so the bump of a landing does not show.
        const [dirX, dirZ] = this.direction();
        const velocity = body.getLinearVelocity();
        if (this.ledge?.busy) this.speed = 0;
        else this.speed += (velocity[0] * dirX + velocity[2] * dirZ - this.speed) * (1 - Math.exp(-15 * dt));

        // A bump, or a step down, is not a fall.
        this.inAir = this.standing ? 0 : this.inAir + dt;
        this.animator?.set("grounded", this.sinceJump > 0.2 && this.inAir < 0.15);
    }

    /** Before every step of the physics, always as long as the last: sets the speed the body goes at. */
    private beforeStep(body: RigidBodyBehaviour, dt: number): void {
        if (!this.usePhysics) return;
        this.sinceJump += dt;
        const now = body.getLinearVelocity();
        const gravity = (PhysicsWorld.main?.gravity[1] ?? -9.81) * body.gravityScale;
        // Gravity did not speed it up in the last step: something holds it. The ground being near is not enough.
        const held = now[1] - this.upSpeed > (gravity * dt) / 2;
        const ground = this.ground();
        this.standing = !!ground && held;
        if (this.holdsEdge(body, dt)) return;
        const [dirX, dirZ] = this.direction();
        let [x, y, z] = now;

        if (ground && this.jumpAsked > 0) {
            // Up from the speed it really has: pushed against a wall, it would rub on it and jump less.
            y = Math.sqrt(2 * Math.abs(gravity) * this.jumpHeight);
            this.jumpAsked = 0;
            this.sinceJump = 0;
            this.standing = false;
            this.animator?.set("grounded", false);
            this.animator?.trigger("jump");
        } else if (ground) {
            this.walk = this.ease(this.walk, this.target, dt);
            x = dirX * this.walk;
            z = dirZ * this.walk;
            // Along the slope, so it neither takes off uphill nor slides down. Until it touches, it goes on falling.
            if (held) y = -(ground.normal[0] * x + ground.normal[2] * z) / ground.normal[1];
        } else {
            // In the air it keeps the speed it has, and the keys only push a little: a wall is not held on to.
            const missingX = dirX * this.target - x;
            const missingZ = dirZ * this.target - z;
            const missing = Math.hypot(missingX, missingZ);
            const part = Math.min(1, (this.airAcceleration * dt) / (missing || 1));
            x += missingX * part;
            z += missingZ * part;
            this.walk = x * dirX + z * dirZ;
        }
        this.upSpeed = y;
        body.setLinearVelocity([x, y, z]);
    }

    /** In the air, an edge may take it: then the LedgeClimber moves it. */
    private holdsEdge(body: RigidBodyBehaviour, dt: number): boolean {
        const ledge = this.ledge;
        if (!ledge || (this.standing && !ledge.busy)) return false;
        const held = ledge.busy;
        if (!ledge.step(body, dt, { x: this.wishX, z: this.wishZ, jump: this.jumpAsked > 0 })) return false;
        // Held, or just up: it starts again from standing still, and the key that climbed does not also jump.
        if (held) this.jumpAsked = 0;
        this.standing = !ledge.busy;
        this.walk = 0;
        this.upSpeed = 0;
        this.sinceJump = 1;
        return true;
    }

    /** What the character stands on, or null in the air. The ray starts inside it, and ignores its own collider. */
    private ground(): RaycastHit | null {
        // Just jumped: the ground is still near, but no longer holds it.
        if (this.sinceJump < 0.2) return null;
        const inside = 0.5;
        const [x, y, z] = this.transform.worldPosition;
        const hit = PhysicsWorld.main?.raycast([x, y + inside, z], [0, -1, 0], inside + this.groundDistance + this.round, true, this.parent);
        // Too steep to stand on: it slides down.
        if (!hit || hit.normal[1] <= 0.6) return null;
        // A round collider touches a slope with its side: the feet, under its middle, stay a little over it.
        const over = this.round * (1 / hit.normal[1] - 1);
        return hit.distance <= inside + this.groundDistance + over ? hit : null;
    }

    // ---- The same for both ----

    /**
     * Tells the Animator's controller how fast the character goes and where
     * it turns; its transitions pick the clips.
     */
    private animate(speed: number, turn: number): void {
        const anim = this.animator;
        if (!anim) return;
        anim.set("speed", speed);
        if (this.ledge?.busy) {
            anim.speed = this.ledge.pace;
            return;
        }
        anim.set("tLeft", turn > 60);
        anim.set("tRight", turn < -60);
        anim.speed = this.pace(anim.state, speed);
        // With physics it jumps only from the ground: beforeStep() tells.
        if (this.usePhysics && this.body) return;
        if (Keybord.isKeyPressed(" ") && this.sinceJump > JUMP_CLIP) {
            this.sinceJump = 0;
            anim.set("grounded", false);
            anim.trigger("jump");
        }
    }

    /** How fast to play the clip of a state, so that the feet do not slide on the ground. */
    private pace(state: string | null | undefined, speed: number): number {
        const made = state === "Run" ? this.runClipSpeed : state === "Dash" ? this.dashClipSpeed : state === "Run Back" ? this.backClipSpeed : 0;
        return made > 0 ? Math.max(0.6, Math.min(1.5, Math.abs(speed) / made)) : 1;
    }
}
