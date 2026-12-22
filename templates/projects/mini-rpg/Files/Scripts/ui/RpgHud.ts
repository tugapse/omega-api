import { ClassMetadata, ClassType } from "omega-game-engine";
import { RpgGame } from "../game/RpgGame";
import { Hero } from "../hero/Hero";
import { element, write } from "./Dom";
import { HudBehaviour } from "./HudBehaviour";
import { HudLayer } from "./HudLayer";
import { STYLE } from "./style";

/** Hearts, what the hero carries, the quest, the E prompt and the dialogue box, over the game. */
export class RpgHud extends HudBehaviour {
    static metadata: ClassMetadata = {
        name: "RpgHud", type: ClassType.EntityBehaviour, path: "Mini RPG",
        description: "Hearts, inventory, the quest and the dialogue box.",
    };

    protected readonly _style = STYLE;
    private _hearts!: HTMLElement;
    private _coins!: HTMLElement;
    private _mushrooms!: HTMLElement;
    private _keys!: HTMLElement;
    private _quest!: HTMLElement;
    private _questText!: HTMLElement;
    private _prompt!: HTMLElement;
    private _toast!: HTMLElement;
    private _dialog!: HTMLElement;
    private _speaker!: HTMLElement;
    private _line!: HTMLElement;
    private _more!: HTMLElement;
    private _faint!: HTMLElement;
    private _help!: HTMLElement;
    private _toastFor = 0;
    private _faintFor = 0;
    private _helpFor = 8;

    constructor() {
        super("RpgHud");
    }

    protected build({ root }: HudLayer): void {
        const game = this.need(RpgGame);
        const bar = element("div", { class: "bar", parent: root });
        this._hearts = element("div", { class: "hearts", parent: bar });
        const bag = element("div", { class: "bag", parent: bar });
        this._coins = element("span", { class: "coins", parent: bag });
        this._mushrooms = element("span", { parent: bag });
        this._keys = element("span", { parent: bag });
        this._quest = element("div", { class: "quest", parent: root });
        element("div", { class: "title", text: "Quest", parent: this._quest });
        this._questText = element("div", { parent: this._quest });
        this._prompt = element("div", { class: "prompt", parent: root });
        this._toast = element("div", { class: "toast", parent: root });
        this._dialog = element("div", { class: "dialog", parent: root });
        this._speaker = element("div", { class: "speaker", parent: this._dialog });
        this._line = element("div", { parent: this._dialog });
        this._more = element("div", { class: "next", parent: this._dialog });
        this._help = element("div", { class: "help", text: "WASD / arrows: walk · Space: sword · E: talk / use", parent: root });
        this._faint = element("div", { class: "faint", text: "You fainted…", parent: root });
        this._faint.hidden = true;
        this.own(game._toast.on((text) => {
            write(this._toast, text);
            this._toastFor = 1.6;
        }));
        this.own(game._fainted.on(() => (this._faintFor = 1.5)));
    }

    protected override onUpdate(dt: number): void {
        super.onUpdate(dt);
        if (!this._hearts) return;
        const game = this.need(RpgGame), inv = game.inventory, health = game.health;
        this.hearts(health.hearts, health.maxHearts);
        write(this._coins, `● ${inv.coins}`);
        write(this._mushrooms, `🍄 ${inv.mushrooms}`);
        this._mushrooms.hidden = game.quest.stage === "unknown" && inv.mushrooms === 0;
        write(this._keys, `🗝 ${inv.keys}`);
        this._keys.hidden = inv.keys === 0;
        const goal = game.quest.goal(inv);
        this._quest.hidden = !goal;
        write(this._questText, goal);

        const line = game.dialogue.current;
        this._dialog.hidden = !line;
        if (line) {
            write(this._speaker, line.speaker);
            this._speaker.hidden = !line.speaker;
            write(this._line, line.text);
            write(this._more, game.dialogue.more > 0 ? "E ▸" : "E ✕");
        }
        const near = line ? null : this.find(Hero)?.nearest(game);
        this._prompt.hidden = !near;
        if (near) this._prompt.innerHTML = `<b>E</b> ${near.prompt}`;

        this._toastFor = Math.max(0, this._toastFor - dt);
        this._toast.style.opacity = this._toastFor > 0.3 ? "1" : String(this._toastFor / 0.3);
        this._faintFor = Math.max(0, this._faintFor - dt);
        this._faint.hidden = this._faintFor === 0;
        this._helpFor = Math.max(0, this._helpFor - dt);
        this._help.style.opacity = String(Math.min(0.75, this._helpFor));
    }

    private _shownHearts = "";

    private hearts(have: number, max: number): void {
        const key = `${have}/${max}`;
        if (key === this._shownHearts) return;
        this._shownHearts = key;
        this._hearts.replaceChildren(...Array.from({ length: max }, (_, i) => element("span", { class: i < have ? "heart" : "heart empty", text: "♥" })));
    }
}
