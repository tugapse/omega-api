import { Color, SceneEntity, UiInput, UiPanel, UiText } from "omega-game-engine";
import { Save } from "../core/Save";
import type { PlayerColors } from "../gameplay/PlayerColors";
import { CpuSkill } from "../rules/cpu";
import { MAX_PLAYERS } from "../rules/match";
import { ModeId, modeOf, MODES } from "../rules/modes";
import type { RoundSetup } from "../rules/Round";
import { Choice } from "./Choice";
import { Looks } from "./Looks";
import { Screen } from "./Screen";
import { UiKit } from "./UiKit";

const NAME_LENGTH = 12, NAMES_PER_ROW = 2;

/** What each row of buttons offers. */
const MODE_OPTIONS = MODES.map((mode) => ({ text: mode.name, value: mode.id }));
const COUNT_OPTIONS = Array.from({ length: MAX_PLAYERS }, (_, i) => ({ text: String(i + 1), value: i + 1 }));
const CPU_OPTIONS: { text: string; value: CpuSkill | "" }[] = [
    { text: "No", value: "" }, { text: "Easy", value: "easy" }, { text: "Medium", value: "medium" }, { text: "Hard", value: "hard" },
];

/** The first screen: the mode, who plays and against whom. It remembers the last choices. */
export class StartMenu extends Screen {
    private readonly about: UiText;
    private readonly players: Choice<number>;
    private readonly fields: SceneEntity[];
    private readonly rows: SceneEntity[];
    private mode: ModeId;
    private count: number;
    private cpu: CpuSkill | "";
    private readonly typed: string[];

    constructor(kit: UiKit, private readonly save: Save, colors: PlayerColors, private readonly onPlay: (setup: RoundSetup) => void) {
        super(kit, "Start menu");
        this.mode = modeOf(save.get("mode", "round")).id;
        this.cpu = save.get<CpuSkill | "">("cpu", "");
        this.count = save.get("players", 1);
        this.typed = save.get<string[]>("names", []);

        const { card } = this;
        this.addLogo();
        const modes = new Choice<ModeId>(kit, card, "Game", MODE_OPTIONS, (id) => this.pickMode(id));
        this.about = this.paragraph(Looks.INK.muted);
        this.players = new Choice<number>(kit, card, "Players", COUNT_OPTIONS, (count) => this.pickCount(count));
        this.rows = [0, 1].map((i) => kit.stack(card, `Names ${i + 1}`, { direction: "row", gap: 6 }));
        this.fields = COUNT_OPTIONS.map((_, i) => {
            const row = this.rows[Math.floor(i / NAMES_PER_ROW)];
            return this.nameField(row, i, colors.of(i));
        });
        const cpus = new Choice<CpuSkill | "">(kit, card, "Against the computer", CPU_OPTIONS, (cpu) => this.pickCpu(cpu));
        kit.mainButton(card, "Play", () => this.play());

        modes.show(this.mode);
        cpus.show(this.cpu);
        this.pickMode(this.mode);
        this.pickCpu(this.cpu);
    }

    private addLogo(): void {
        const { kit } = this, { lime, cyan } = Looks.INK;
        const logo = kit.stack(this.card, "Logo", { direction: "row", gap: 10 });
        kit.text(logo, "Omega", Looks.display(34, lime, Looks.glow(lime)));
        kit.text(logo, "Golf", Looks.display(34, cyan, Looks.glow(cyan)));
    }

    private pickMode(id: ModeId): void {
        this.mode = id;
        this.save.set("mode", id);
        this.about.text = modeOf(id).description;
    }

    private pickCpu(cpu: CpuSkill | ""): void {
        this.cpu = cpu;
        this.save.set("cpu", cpu);
        // Four people and the computer do not fit.
        this.players.allow(MAX_PLAYERS, !cpu);
        this.pickCount(this.count);
    }

    private pickCount(count: number): void {
        this.count = Math.min(count, this.cpu ? MAX_PLAYERS - 1 : MAX_PLAYERS);
        this.save.set("players", this.count);
        this.players.show(this.count);
        this.fields.forEach((field, i) => { field.active = i < this.count; });
        this.rows.forEach((row, i) => { row.active = i * NAMES_PER_ROW < this.count; });
    }

    /** Where a player writes their name, with a dot of their colour. */
    private nameField(row: SceneEntity, player: number, [r, g, b]: number[]): SceneEntity {
        const { fg, muted } = Looks.INK, input = Object.assign(new UiInput(), {
            value: this.typed[player] ?? "", placeholder: `Player ${player + 1}`, maxLength: NAME_LENGTH, size: 14, padding: 26,
            color: Looks.color(fg), placeholderColor: Looks.color(muted),
        });
        input.onChange.subscribe((name) => {
            this.typed[player] = name;
            this.save.set("names", this.typed);
        });
        input.onSubmit.subscribe(() => this.play());
        const field = this.kit.add(row, `Name ${player + 1}`, (rect) => {
            rect.size = { x: 0, y: 34 };
            rect.grow = 1;
        }, Looks.glass(10, Looks.INK.line, 0.4), input);
        const dot = Object.assign(new UiPanel(), { color: new Color(r, g, b), radius: 4, blocksPointer: false });
        this.kit.add(field, "Colour", (rect) => {
            rect.size = { x: 8, y: 8 };
            rect.anchorTo("left", { x: 10, y: 0 });
        }, dot);
        return field;
    }

    private play(): void {
        const names = Array.from({ length: this.count }, (_, i) => this.typed[i]?.trim() || `Player ${i + 1}`);
        this.onPlay({ mode: modeOf(this.mode), names, cpu: this.cpu || undefined });
    }
}
