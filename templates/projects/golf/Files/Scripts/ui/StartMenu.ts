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

const NAME_LENGTH = 12;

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

        const { lime, cyan, muted } = Looks.INK, { card } = this;
        const logo = kit.stack(card, "Logo", { direction: "row", gap: 10 });
        kit.text(logo, "Omega", Looks.display(34, lime, Looks.glow(lime)));
        kit.text(logo, "Golf", Looks.display(34, cyan, Looks.glow(cyan)));
        const modes = new Choice<ModeId>(kit, card, "Game", MODES.map((m) => ({ text: m.name, value: m.id })), (id) => this.pickMode(id));
        this.about = this.paragraph(muted);
        const counts = Array.from({ length: MAX_PLAYERS }, (_, i) => ({ text: String(i + 1), value: i + 1 }));
        this.players = new Choice<number>(kit, card, "Players", counts, (count) => this.pickCount(count));
        this.rows = [0, 1].map((i) => kit.stack(card, `Names ${i + 1}`, { direction: "row", gap: 6 }));
        this.fields = Array.from({ length: MAX_PLAYERS }, (_, i) => this.nameField(this.rows[i >> 1], i, colors.of(i)));
        const skills = [["No", ""], ["Easy", "easy"], ["Medium", "medium"], ["Hard", "hard"]] as const;
        const cpus = new Choice<CpuSkill | "">(kit, card, "Against the computer", skills.map(([text, value]) => ({ text, value })), (cpu) => this.pickCpu(cpu));
        kit.mainButton(card, "Play", () => this.play());

        modes.show(this.mode);
        cpus.show(this.cpu);
        this.pickMode(this.mode);
        this.pickCpu(this.cpu);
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
        this.rows.forEach((row, i) => { row.active = i * 2 < this.count; });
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
