import { Save } from "../core/Save";
import type { MatchSetup } from "../gameplay/BowlingGame";
import type { PlayerColors } from "../gameplay/PlayerColors";
import { CpuSkill } from "../rules/cpu";
import { MAX_PLAYERS } from "../rules/match";
import { ModeId, modeOf, MODES } from "../rules/modes";
import { Choice } from "./Choice";
import { element, write } from "./Dom";

/** The first screen: the mode, who plays and against whom. It remembers the last choices. */
export class StartMenu {
    private readonly root: HTMLElement;
    private readonly about: HTMLElement;
    private readonly names: HTMLElement;
    private readonly players: Choice<number>;
    private mode: ModeId;
    private count: number;
    private cpu: CpuSkill | "";
    private readonly typed: string[];

    constructor(
        parent: HTMLElement, private readonly save: Save, private readonly colors: PlayerColors,
        private readonly onPlay: (setup: MatchSetup) => void,
    ) {
        this.mode = modeOf(save.get("mode", "classic")).id;
        this.cpu = save.get<CpuSkill | "">("cpu", "");
        this.count = save.get("players", 1);
        this.typed = save.get<string[]>("names", []);

        this.root = element("div", { class: "screen", parent });
        const card = element("div", { class: "card", parent: this.root });
        const logo = element("h1", { class: "logo display", text: "Omega", parent: card });
        element("span", { text: "Bowling", parent: logo });
        const modes = new Choice<ModeId>(card, "Mode", MODES.map((m) => ({ text: m.name, value: m.id })), (id) => this.pickMode(id));
        this.about = element("p", { class: "about", parent: card });
        const counts = Array.from({ length: MAX_PLAYERS }, (_, i) => ({ text: String(i + 1), value: i + 1 }));
        this.players = new Choice<number>(card, "Players", counts, (count) => this.pickCount(count));
        this.names = element("div", { class: "names", parent: card });
        const skills = [["No", ""], ["Easy", "easy"], ["Medium", "medium"], ["Hard", "hard"]] as const;
        const cpus = new Choice<CpuSkill | "">(card, "Against the computer", skills.map(([text, value]) => ({ text, value })), (cpu) => this.pickCpu(cpu));
        element("button", { class: "main", text: "Play", parent: card, onClick: () => this.play() });

        modes.show(this.mode);
        cpus.show(this.cpu);
        this.pickMode(this.mode);
        this.pickCpu(this.cpu);
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }

    private pickMode(id: ModeId): void {
        this.mode = id;
        this.save.set("mode", id);
        write(this.about, modeOf(id).description);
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
        this.names.replaceChildren(...Array.from({ length: this.count }, (_, i) => this.nameField(i)));
    }

    private nameField(player: number): HTMLInputElement {
        const label = `Player ${player + 1}`;
        const input = element("input", { attributes: { maxlength: "12", placeholder: label, "aria-label": `Name of ${label}` } });
        input.value = this.typed[player] ?? "";
        input.style.setProperty("--player", this.colors.css(player));
        input.addEventListener("input", () => {
            this.typed[player] = input.value;
            this.save.set("names", this.typed);
        });
        input.addEventListener("keydown", (event) => { if (event.key === "Enter") this.play(); });
        return input;
    }

    private play(): void {
        const names = Array.from({ length: this.count }, (_, i) => this.typed[i]?.trim() || `Player ${i + 1}`);
        this.onPlay({ mode: modeOf(this.mode), names, cpu: this.cpu || undefined });
    }
}
