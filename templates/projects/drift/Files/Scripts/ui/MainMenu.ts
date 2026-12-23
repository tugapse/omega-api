import { SceneEntity, Scenes, UiText } from "omega-game-engine";
import type { RaceGame } from "../gameplay/RaceGame";
import { Championship } from "../rules/Championship";
import { Cup, CUPS } from "../rules/Cup";
import { ModeId, Session } from "../rules/Session";
import { TimeText } from "../rules/TimeText";
import { Choice, Option } from "./Choice";
import { Looks } from "./Looks";
import { Pick, PickGrid } from "./PickGrid";
import { fit, UiKit } from "./UiKit";

const MODES: (Option<ModeId> & { about: string })[] = [
    { text: "Championship", value: "cup", about: "Three cups of three races against five rivals. A podium opens the next cup." },
    { text: "Single race", value: "race", about: "One race on any track, against five rivals in a car like yours." },
    { text: "Time trial", value: "trial", about: "Alone on the track, against the ghost of your best lap." },
];

const WIDTH = 560;

/** The first screen: what to play, where, and in which car. The computer races behind it. */
export class MainMenu {
    readonly root: SceneEntity;
    private readonly about: UiText;
    private readonly placeTitle: UiText;
    private readonly places: PickGrid;
    private readonly carsTitle: UiText;
    private readonly cars: PickGrid;
    private mode: ModeId = "cup";
    private cup = 0;
    private track = "";

    constructor(kit: UiKit, private readonly game: RaceGame) {
        const ink = Looks.INK;
        this.root = kit.canvas("Main menu", 10, true);
        kit.veil(this.root, 0.35);
        const box = kit.box(this.root, "Menu", (rect) => {
            rect.size.x = WIDTH;
            rect.fitHeight = true;
            rect.anchorTo("center");
        });
        const logo = kit.stack(box, "Logo", { direction: "row", gap: 10 });
        kit.text(logo, "Omega", Looks.display(40, ink.fg, Looks.LIFTED));
        kit.text(logo, "Drift", Looks.display(40, ink.orange, Looks.glow(ink.orange)));
        new Choice(kit, box, "Game", MODES, (mode) => {
            this.mode = mode;
            this.refresh();
        }).show(this.mode);
        this.about = UiKit.textOf(kit.text(box, "", Looks.body(13, ink.fg, { align: "left", wrap: true }), (rect) => {
            rect.size.x = WIDTH - 48;
            rect.fitHeight = true;
        }));
        this.placeTitle = UiKit.textOf(kit.text(box, "", Looks.body(12, ink.muted, { align: "left" }), fit));
        this.places = new PickGrid(kit, box, "Places", 3, 164);
        this.carsTitle = UiKit.textOf(kit.text(box, "", Looks.body(12, ink.muted, { align: "left" }), fit));
        this.cars = new PickGrid(kit, box, "Cars", 4, 121);
        kit.button(box, "Start", () => this.start(), true);
    }

    set visible(visible: boolean) {
        this.root.active = visible;
        if (visible) this.refresh();
    }

    private refresh(): void {
        this.about.text = MODES.find((mode) => mode.value === this.mode)!.about;
        this.placeTitle.text = this.mode === "cup" ? "Cup" : "Track";
        this.places.show(this.mode === "cup" ? this.cupPicks() : this.trackPicks());
        this.carsTitle.text = `Car · medals: ${this.game.progress.medals}`;
        this.cars.show(this.carPicks());
    }

    private cupPicks(): Pick[] {
        const progress = this.game.progress;
        return CUPS.map((cup, i) => {
            const best = progress.cupPlace(cup.name);
            return {
                title: cup.name, note: best ? `Best place: ${best}` : cup.place, chosen: i === this.cup,
                closed: progress.isCupOpen(i) ? undefined : "Needs a podium in the one before",
                onPick: () => this.pick(() => { this.cup = i; }),
            };
        });
    }

    private trackPicks(): Pick[] {
        const progress = this.game.progress;
        this.track ||= this.game.sceneName;
        return Scenes.names.map((scene) => {
            const record = progress.track(scene);
            const note = [Cup.placeOf(scene), record.lap ? TimeText.of(record.lap) : ""].filter(Boolean).join(" · ");
            return {
                title: scene, note, chosen: scene === this.track, medals: [record.lapMedal, record.driftMedal],
                onPick: () => this.pick(() => { this.track = scene; }),
            };
        });
    }

    private carPicks(): Pick[] {
        const progress = this.game.progress, garage = this.game.garage;
        const open = garage.filter((car) => progress.medals >= car.medals);
        if (!open.some((car) => car.title === progress.car)) progress.car = open[0]?.title ?? "";
        return garage.map((car) => ({
            title: car.title, note: car.about, chosen: car.title === progress.car,
            color: "#" + [car.paint.r, car.paint.g, car.paint.b].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join(""),
            closed: open.includes(car) ? undefined : `Opens with ${car.medals} medals`,
            onPick: () => this.pick(() => { progress.car = car.title; }),
        }));
    }

    private pick(change: () => void): void {
        change();
        this.refresh();
    }

    private start(): void {
        const car = this.game.progress.car;
        if (this.mode !== "cup") {
            void this.game.play(new Session(this.mode, this.track || this.game.sceneName, false, car));
            return;
        }
        const championship = new Championship(this.cup), race = championship.race;
        void this.game.play(new Session("cup", race.scene, race.reversed, car, championship));
    }
}
