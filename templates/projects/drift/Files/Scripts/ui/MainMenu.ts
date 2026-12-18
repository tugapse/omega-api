import { Scenes } from "omega-game-engine";
import type { RaceGame } from "../gameplay/RaceGame";
import { Championship } from "../rules/Championship";
import { CUPS, placeOf } from "../rules/cups";
import { ModeId, Session } from "../rules/Session";
import { formatTime } from "../rules/times";
import { Choice } from "./Choice";
import { element, write } from "./Dom";
import { medal } from "./medal";
import { showPicks } from "./Picks";

const MODES: { text: string; value: ModeId; about: string }[] = [
    { text: "Championship", value: "cup", about: "Three cups of three races against five rivals. A podium opens the next cup." },
    { text: "Single race", value: "race", about: "One race on any track, against five rivals in a car like yours." },
    { text: "Time trial", value: "trial", about: "Alone on the track, against the ghost of your best lap." },
];

/** The first screen: what to play, where and in which car. */
export class MainMenu {
    private readonly root: HTMLElement;
    private readonly about: HTMLElement;
    private readonly placeTitle: HTMLElement;
    private readonly places: HTMLElement;
    private readonly medals: HTMLElement;
    private readonly cars: HTMLElement;
    private mode: ModeId = "cup";
    private cup = 0;
    private track = "";

    constructor(parent: HTMLElement, private readonly game: RaceGame) {
        this.root = element("div", { class: "screen", parent });
        const card = element("div", { class: "card menu", parent: this.root });
        const logo = element("h1", { class: "logo display", text: "Omega ", parent: card });
        element("span", { text: "Drift", parent: logo });
        const modes = new Choice(card, "Game", MODES, (mode) => {
            this.mode = mode;
            this.refresh();
        });
        modes.show(this.mode);
        this.about = element("p", { class: "about", parent: card });
        this.placeTitle = element("span", { class: "label", parent: card });
        this.places = element("div", { class: "picks", parent: card });
        this.medals = element("span", { class: "label", parent: card });
        this.cars = element("div", { class: "picks", style: "--columns:4", parent: card });
        element("button", { class: "main", text: "Start", parent: card, onClick: () => this.start() });
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
        if (visible) this.refresh();
    }

    private refresh(): void {
        write(this.about, MODES.find((mode) => mode.value === this.mode)!.about);
        write(this.placeTitle, this.mode === "cup" ? "Cup" : "Track");
        if (this.mode === "cup") this.showCups();
        else this.showTracks();
        write(this.medals, `Car · medals: ${this.game.progress.medals}`);
        this.showCars();
    }

    private showCups(): void {
        const { progress } = this.game;
        showPicks(this.places, CUPS.map(({ name, place }, i) => {
            const best = progress.cupPlace(name);
            return {
                title: name, note: best ? `Best place: ${best}` : place, chosen: i === this.cup,
                closed: progress.isCupOpen(i) ? undefined : "Needs a podium in the one before", onPick: () => this.pick(() => { this.cup = i; }),
            };
        }));
    }

    private showTracks(): void {
        const { progress } = this.game;
        this.track ||= this.game.sceneName;
        showPicks(this.places, Scenes.names.map((scene) => {
            const record = progress.track(scene), notes = [placeOf(scene), record.lap ? formatTime(record.lap) : ""];
            return {
                title: scene, note: notes.filter(Boolean).join(" · "), chosen: scene === this.track, onPick: () => this.pick(() => { this.track = scene; }),
                extra: (parent) => {
                    const row = element("span", { class: "medals", text: "lap ", parent });
                    medal(row, record.lapMedal);
                    row.append(" drift ");
                    medal(row, record.driftMedal);
                },
            };
        }));
    }

    private showCars(): void {
        const { progress, garage } = this.game, open = garage.filter((car) => progress.medals >= car.medals.value);
        if (!open.some((car) => car.title === progress.car)) progress.car = open[0]?.title ?? "";
        showPicks(this.cars, garage.map((car) => ({
            title: car.title, note: car.about, chosen: car.title === progress.car,
            color: `rgb(${[car.paint.r, car.paint.g, car.paint.b].map((v) => Math.round(v * 255)).join(",")})`,
            closed: open.includes(car) ? undefined : `Opens with ${car.medals.value} medals`,
            onPick: () => this.pick(() => { progress.car = car.title; }),
        })));
    }

    private pick(change: () => void): void {
        change();
        this.refresh();
    }

    private start(): void {
        const { car } = this.game.progress;
        if (this.mode !== "cup") return void this.game.play(new Session(this.mode, this.track || this.game.sceneName, false, car));
        const championship = new Championship(this.cup), { scene, reversed } = championship.race;
        void this.game.play(new Session("cup", scene, reversed, car, championship));
    }
}
