import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, UiButton, UiInput, UiPanel, UiText } from "omega-game-engine";
import { Save } from "../core/Save";
import { BowlingGame } from "../gameplay/BowlingGame";
import { PlayerColors } from "../gameplay/PlayerColors";
import type { CpuSkill } from "../rules/cpu";
import { MAX_PLAYERS } from "../rules/match";
import { modeOf, MODES } from "../rules/modes";
import { Choice } from "./Choice";
import { part, partsIn } from "../core/parts";
import { Screen } from "./Screen";

/** What the buttons of "Against the computer" mean, in their order. */
const SKILLS: readonly (CpuSkill | "")[] = ["", "easy", "medium", "hard"];

/** The first screen: the mode, who plays and against whom. It remembers the last choices. */
export class StartMenu extends Screen {
    static metadata: ClassMetadata = {
        name: "StartMenu", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "The first screen: picks the game and the players.",
    };

    @header("Choices")
    @entity("Choice") mode: SceneEntity | null = null;
    @entity(UiText) aboutMode: SceneEntity | null = null;
    @entity("Choice") players: SceneEntity | null = null;
    @entity("Choice") computer: SceneEntity | null = null;

    @header("Players")
    @entity firstNames: SceneEntity | null = null;
    @entity moreNames: SceneEntity | null = null;

    @header("Go")
    @entity(UiButton) play: SceneEntity | null = null;

    private readonly _save = new Save("omega-bowling");
    private _mode = 0;
    private _count = 1;
    private _skill = 0;
    private _names: string[] = [];

    protected override onStart(): void {
        super.onStart();
        this._mode = MODES.indexOf(modeOf(this._save.get("mode", "classic")));
        this._skill = Math.max(0, SKILLS.indexOf(this._save.get<CpuSkill | "">("cpu", "")));
        this._count = this._save.get("players", 1);
        this._names = this._save.get<string[]>("names", []);

        this.own(part(this.mode, Choice).onPick.on((mode) => this.pickMode(mode)));
        this.own(part(this.players, Choice).onPick.on((button) => this.pickCount(button + 1)));
        this.own(part(this.computer, Choice).onPick.on((skill) => this.pickSkill(skill)));
        this.own(part(this.play, UiButton).onClick.subscribe(() => this.start()));
        this.fields.forEach((field, player) => this.prepareField(field, player));
        this.own(this.need(BowlingGame).onStage.on((stage) => { this.visible = stage === "menu"; }));
    }

    protected override onReady(): void {
        part(this.mode, Choice).show(this._mode);
        part(this.computer, Choice).show(this._skill);
        this.pickMode(this._mode);
        this.pickSkill(this._skill);
    }

    private pickMode(mode: number): void {
        this._mode = mode;
        this._save.set("mode", MODES[mode].id);
        part(this.aboutMode, UiText).text = MODES[mode].description;
    }

    private pickSkill(skill: number): void {
        this._skill = skill;
        this._save.set("cpu", SKILLS[skill]);
        // Four people and the computer do not fit.
        part(this.players, Choice).allow(MAX_PLAYERS - 1, !SKILLS[skill]);
        this.pickCount(this._count);
    }

    private pickCount(count: number): void {
        this._count = Math.min(count, SKILLS[this._skill] ? MAX_PLAYERS - 1 : MAX_PLAYERS);
        this._save.set("players", this._count);
        part(this.players, Choice).show(this._count - 1);
        this.fields.forEach((field, player) => { field.parent.active = player < this._count; });
        this.moreNames!.active = this._count > partsIn(this.firstNames!, UiInput).length;
    }

    /** Where the players write their names. */
    private get fields(): UiInput[] {
        return [...partsIn(this.firstNames!, UiInput), ...partsIn(this.moreNames!, UiInput)];
    }

    /** Each field remembers its name, and has a dot in the colour of its player. */
    private prepareField(field: UiInput, player: number): void {
        const [r, g, b] = this.need(PlayerColors).of(player), [dot] = partsIn(field.parent, UiPanel);
        dot.color = new Color(r, g, b);
        field.value = this._names[player] ?? "";
        this.own(field.onSubmit.subscribe(() => this.start()));
        this.own(field.onChange.subscribe((name) => {
            this._names[player] = name;
            this._save.set("names", this._names);
        }));
    }

    private start(): void {
        const names = Array.from({ length: this._count }, (_, i) => this._names[i]?.trim() || `Player ${i + 1}`);
        this.need(BowlingGame).startMatch({ mode: MODES[this._mode], names, cpu: SKILLS[this._skill] || undefined });
    }
}
