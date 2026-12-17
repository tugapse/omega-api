// Levels drawn as text, as entities with the behaviours of the game: enough to
// play one without an editor or a screen.
//   # solid   B brick   ? coin block   ! power block   * star block   ^ spikes
//   o coin    $ big coin   g blob   k beetle   v buzzer   C checkpoint
//   S start   F flag   G exit gate   H entrance gate   M boss
//   === platform (--- its track across, ||| up and down)   ~~~ it falls
import { EntityBehaviour, Scene, SceneEntity } from "omega-game-engine";
import { HeroInput, NO_INPUT } from "../Files/Scripts/rules/heroMotion";
import { TileGrid } from "../Files/Scripts/rules/TileGrid";
import { Level } from "../Files/Scripts/level/Level";
import { LevelEvent } from "../Files/Scripts/level/LevelEvent";
import { Block } from "../Files/Scripts/level/Block";
import { Brick } from "../Files/Scripts/level/Brick";
import { BonusBlock } from "../Files/Scripts/level/BonusBlock";
import { Spikes } from "../Files/Scripts/level/Spikes";
import { Gate } from "../Files/Scripts/level/Gate";
import { MovingPlatform } from "../Files/Scripts/level/MovingPlatform";
import { FallingPlatform } from "../Files/Scripts/level/FallingPlatform";
import { Checkpoint } from "../Files/Scripts/level/Checkpoint";
import { GoalFlag } from "../Files/Scripts/level/GoalFlag";
import { Coin } from "../Files/Scripts/items/Coin";
import { BigCoin } from "../Files/Scripts/items/BigCoin";
import { Battery } from "../Files/Scripts/items/Battery";
import { Thruster } from "../Files/Scripts/items/Thruster";
import { Star } from "../Files/Scripts/items/Star";
import { Blob } from "../Files/Scripts/enemies/Blob";
import { Beetle } from "../Files/Scripts/enemies/Beetle";
import { Buzzer } from "../Files/Scripts/enemies/Buzzer";
import { Boss } from "../Files/Scripts/enemies/Boss";
import { KingBlob } from "../Files/Scripts/enemies/KingBlob";
import { Hero } from "../Files/Scripts/hero/Hero";
import { HeroControls } from "../Files/Scripts/hero/HeroControls";
import { HeroLook } from "../Files/Scripts/hero/HeroLook";
import { HeroPower } from "../Files/Scripts/hero/HeroPower";
import { Score } from "../Files/Scripts/hero/Score";
import { Spark } from "../Files/Scripts/hero/Spark";
import { SparkShooter } from "../Files/Scripts/hero/SparkShooter";
import { LevelGame } from "../Files/Scripts/flow/LevelGame";
import { Bursts } from "../Files/Scripts/view/Bursts";
import { SideCamera } from "../Files/Scripts/view/SideCamera";

/** The solid tiles of a text level, for the rules that need nothing else. */
export function gridOf(rows: string[]): TileGrid {
    const grid = new TileGrid();
    rows.forEach((row, r) => [...row].forEach((c, x) => {
        if ("#B?!*".includes(c)) grid.set(x, rows.length - 1 - r, "solid");
        if (c === "^") grid.set(x, rows.length - 1 - r, "spikes");
    }));
    return grid;
}

interface PrizeMaker { prefab: string; make: () => EntityBehaviour }
const PRIZES: PrizeMaker[] = [
    { prefab: "battery", make: () => new Battery() }, { prefab: "thruster", make: () => new Thruster() }, { prefab: "star", make: () => new Star() },
];

/** A level that is being played. */
export class TextLevel {
    readonly scene = new Scene();
    readonly events: LevelEvent[] = [];
    readonly level = new Level();
    readonly hero = new Hero();
    readonly power = new HeroPower();
    readonly score = new Score();
    readonly game = new LevelGame();
    readonly controls = new HeroControls();
    readonly rows: string[];
    input: HeroInput = { ...NO_INPUT };

    constructor(rows: string[], boss: () => Boss = () => new KingBlob()) {
        this.rows = rows;
        this.add("Level", 0, 0, this.level, this.score, this.game, new Bursts());
        rows.forEach((row, r) => [...row].forEach((c, x) => this.put(c, x, rows.length - 1 - r, boss)));
        this.add("Spark 1", 0, 0, new Spark());
        this.add("Spark 2", 0, 0, new Spark());
        this.add("Camera", 0, 0, new SideCamera());
        this.controls._autopilot = () => {
            const now = this.input;
            this.input = { ...now, jumpPressed: false };
            return now;
        };
        this.givePrizes();
        this.level._happened.on((event) => this.events.push(event));
        this.scene.isRunning = true;
        this.scene.update(1 / 60);
        this.scene.update(0);
    }

    /** Prefabs come from files; here the prizes are made on the spot. */
    private givePrizes(): void {
        this.level.preload = () => { };
        this.level.spawn = async (prefab, position) => {
            const behaviour = PRIZES.find((p) => p.prefab === prefab)!.make() as Battery;
            this.add(prefab, position[0], position[1], behaviour);
            behaviour.begin(position);
            (this.level as any)._actors.push(behaviour);
        };
    }

    private add(name: string, x: number, y: number, ...behaviours: EntityBehaviour[]): SceneEntity {
        const entity = new SceneEntity(name);
        entity.transform.setLocalPosition(x, y, 0);
        for (const behaviour of behaviours) entity.addBehaviour(behaviour);
        this.scene.addEntity(entity);
        return entity;
    }

    private parts(root: SceneEntity, ...names: string[]): void {
        for (const name of names) {
            const part = this.add(name, 0, 0);
            part.transform.setParent(root.transform);
        }
    }

    private at(x: number, r: number): string {
        return this.rows[r]?.[x] ?? ".";
    }

    private put(c: string, x: number, y: number, boss: () => Boss): void {
        const middle = x + 0.5;
        if (c === "#") this.add("Block", x, y, new Block());
        else if (c === "B") this.add("Brick", middle, y + 0.5, new Brick());
        else if ("?!*".includes(c)) this.bonus(c, middle, y + 0.5);
        else if (c === "^") this.add("Spikes", middle, y, new Spikes());
        else if (c === "o") this.add("Coin", middle, y + 0.5, new Coin());
        else if (c === "$") this.add("Big coin", middle, y + 0.5, new BigCoin());
        else if (c === "g") this.parts(this.add("Blob", middle, y, new Blob()), "Body");
        else if (c === "k") this.parts(this.add("Beetle", middle, y, new Beetle()), "Body", "Outside");
        else if (c === "v") this.parts(this.add("Buzzer", middle, y, new Buzzer()), "Body", "Wing left", "Wing right");
        else if (c === "M") this.parts(this.add("Boss", middle, y, boss()), "Body", "Rotor left", "Rotor right");
        else if (c === "C") this.parts(this.add("Checkpoint", middle, y, new Checkpoint()), "Flag on", "Flag off");
        else if (c === "F") this.parts(this.add("Flag", middle, y, new GoalFlag()), "Flag");
        else if (c === "G" || c === "H") this.add("Gate", middle, y, Object.assign(new Gate(), { height: 1, entrance: c === "H" }));
        else if (c === "S") this.add("Hero", middle, y, this.hero, this.power, this.controls, new HeroLook(), new SparkShooter());
        else if ((c === "=" || c === "~") && this.at(x - 1, this.rows.length - 1 - y) !== c) this.platform(c, x, y);
    }

    private bonus(c: string, x: number, y: number): void {
        const block = new BonusBlock();
        if (c === "!") Object.assign(block, { prizePrefab: "battery", bigPrizePrefab: "thruster" });
        if (c === "*") block.prizePrefab = "star";
        this.parts(this.add("Bonus", x, y, block), "Full", "Empty", "Coin");
    }

    private platform(c: string, x: number, y: number): void {
        const r = this.rows.length - 1 - y;
        let width = 1;
        while (this.at(x + width, r) === c) width++;
        if (c === "~") {
            this.add("Falling", x, y + 1, Object.assign(new FallingPlatform(), { width }));
            return;
        }
        const count = (dx: number, dy: number, from: number, track: string) => {
            let n = 0;
            while (this.at(from + dx * (n + 1), r + dy * (n + 1)) === track) n++;
            return n;
        };
        let back = count(-1, 0, x, "-"), ahead = count(1, 0, x + width - 1, "-");
        const upright = back + ahead === 0;
        if (upright) for (let i = 0; i < width; i++) {
            back = Math.max(back, count(0, 1, x + i, "|"));
            ahead = Math.max(ahead, count(0, -1, x + i, "|"));
        }
        this.add("Moving", x, y + 1, Object.assign(new MovingPlatform(), { width, back, ahead, upright }));
    }

    all<T extends EntityBehaviour>(type: abstract new (...args: any[]) => T): T[] {
        return this.scene.objects.flatMap((e) => e.behaviours.filter((b): b is T => b instanceof type));
    }

    /** Plays with these buttons down, until `until` or the end of the try. Returns what happened. */
    run(input: Partial<HeroInput>, seconds: number, until?: () => boolean): string[] {
        const from = this.events.length;
        this.input = { ...NO_INPUT, ...input };
        for (let t = 0; t < seconds && this.game.stage === "play" && !until?.(); t += 1 / 120) this.scene.update(1 / 120);
        return this.events.slice(from).map((event) => event.type);
    }

    jump(hold = 0.6): string[] {
        return this.run({ jump: true, jumpPressed: true }, hold);
    }

    drop(x: number, y: number): void {
        Object.assign(this.hero._body, { x, y, vx: 0, vy: 0, onGround: false });
    }
}
