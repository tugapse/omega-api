import { ClassMetadata, ClassType, Scenes } from "omega-game-engine";
import { Keys } from "../core/Keys";
import { loadProgress } from "../flow/saved";
import { isOpen, levelNames, levelProgress, levelTitle, Progress, totals } from "../rules/progress";
import { element } from "./Dom";
import { HudBehaviour } from "./HudBehaviour";
import { HudLayer } from "./HudLayer";
import { soundSwitches } from "./SoundSwitches";
import { diamonds, STYLE } from "./style";

/** The title and the map: every scene of the project called "1-2 Something" is a level. */
export class MapHud extends HudBehaviour {
    static metadata: ClassMetadata = {
        name: "MapHud", type: ClassType.EntityBehaviour, path: "Platformer/HUD",
        description: "The map of the levels: every scene called \"1-2 Something\" is one.",
    };

    title = "Omega Run";
    subtitle = "Take Bit to the flag, through three worlds.";
    /** The names of the worlds, with commas between them. */
    worlds = "Green Meadow, Crystal Caves, Cloud Factory";
    /** Every level can be played from the start. */
    allOpen = false;

    protected readonly _style = STYLE;
    private readonly _keys = new Keys();
    private _levels: string[] = [];
    private _nodes: HTMLElement[] = [];
    private _picked = 0;
    private _opening = false;

    constructor() {
        super("MapHud");
    }

    protected build({ root }: HudLayer): void {
        const progress = loadProgress(), map = element("div", { class: "map", parent: root });
        this._levels = levelNames(Scenes.names);
        element("h1", { class: "display", text: this.title, parent: map });
        element("p", { class: "tag", text: this.subtitle, parent: map });
        const worlds = element("div", { class: "worlds", parent: map });
        const lists = new Map<number, HTMLElement>();
        this._nodes = this._levels.map((name, index) => {
            const { world } = levelTitle(name);
            if (!lists.has(world)) lists.set(world, this.worldCard(worlds, world));
            return this.node(lists.get(world)!, name, index, progress);
        });
        const { done, big, points } = totals(progress, this._levels);
        const sum = done ? ` · ${done}/${this._levels.length} levels, ${big} big coins, ${points} points` : "";
        element("p", { class: "foot", text: `Arrows to run, Space to jump, Shift to run faster, Esc to pause${sum}`, parent: map });
        soundSwitches(map);
        const next = this._levels.findIndex((name, i) => !levelProgress(progress, name).done && this.open(progress, i));
        this.pick(Math.max(0, next));
    }

    private worldCard(parent: HTMLElement, world: number): HTMLElement {
        const card = element("section", { class: "world", parent });
        element("h2", { class: "display", text: `${world} · ${this.worlds.split(",")[world - 1]?.trim() ?? ""}`, parent: card });
        return card;
    }

    private node(parent: HTMLElement, name: string, index: number, progress: Progress): HTMLElement {
        const { number, title } = levelTitle(name), { big, best } = levelProgress(progress, name), open = this.open(progress, index);
        const node = element("button", { class: open ? "node" : "node locked", parent, onClick: () => this.play(index) });
        element("span", { class: "num", text: number, parent: node });
        element("span", { class: "title", text: open ? title : `🔒 ${title}`, parent: node });
        element("span", { class: "found", text: diamonds(big), parent: node });
        if (best) element("span", { class: "best", text: `${best} points`, parent: node });
        return node;
    }

    private open(progress: Progress, index: number): boolean {
        return this.allOpen || isOpen(progress, this._levels, index);
    }

    private pick(index: number): void {
        if (!this._nodes[index]) return;
        this._nodes[this._picked]?.classList.remove("picked");
        this._picked = index;
        this._nodes[index].classList.add("picked");
        this._nodes[index].scrollIntoView({ block: "nearest" });
    }

    private play(index: number): void {
        if (this._opening || !this.open(loadProgress(), index)) return;
        this.pick(index);
        this._opening = true;
        Scenes.load(this._levels[index]).catch((error) => {
            this._opening = false;
            console.error(error);
        });
    }

    protected override onUpdate(dt: number): void {
        super.onUpdate(dt);
        if (this._keys.pressed("ArrowDown", "s")) this.pick(this._picked + 1);
        if (this._keys.pressed("ArrowUp", "w")) this.pick(this._picked - 1);
        if (this._keys.pressed("ArrowRight", "d")) this.pick(this._picked + 3);
        if (this._keys.pressed("ArrowLeft", "a")) this.pick(this._picked - 3);
        if (this._keys.pressed("Enter", " ")) this.play(this._picked);
    }
}
