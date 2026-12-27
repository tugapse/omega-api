import { ClassMetadata, ClassType, entity, header, SceneEntity, UiButton, UiText } from "omega-game-engine";
import { RaceGame } from "../gameplay/RaceGame";
import { Championship } from "../rules/Championship";
import { Cup, CUPS } from "../rules/Cup";
import { ModeId, Session } from "../rules/Session";
import { TimeText } from "../rules/TimeText";
import { Choice } from "./Choice";
import { part, partsIn } from "../core/parts";
import { PickCard } from "./PickCard";
import { Screen } from "./Screen";

/** The ways to play, in the order of their buttons. */
const MODES: { mode: ModeId; about: string }[] = [
    { mode: "cup", about: "Three cups of three races against five rivals. A podium opens the next cup." },
    { mode: "race", about: "One race on any track, against five rivals in a car like yours." },
    { mode: "trial", about: "Alone on the track, against the ghost of your best lap." },
];

/** The first screen: what to play, where, and in which car. The computer races behind it. */
export class MainMenu extends Screen {
    static metadata: ClassMetadata = {
        name: "MainMenu", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "The first screen: picks the game, the track and the car.",
    };

    @header("What to play")
    @entity(Choice) modes: SceneEntity | null = null;
    @entity(UiText) aboutMode: SceneEntity | null = null;

    @header("Cards")
    /** Only one of the two is seen: the cups of a championship, or the tracks. */
    @entity cups: SceneEntity | null = null;
    @entity tracks: SceneEntity | null = null;
    @entity cars: SceneEntity | null = null;
    @entity(UiText) carsLabel: SceneEntity | null = null;

    @header("Buttons")
    @entity(UiButton) start: SceneEntity | null = null;

    private _mode: ModeId = "cup";
    private _cup = CUPS[0].name;
    private _track = "";

    protected override onStart(): void {
        super.onStart();
        const game = this.need(RaceGame);
        this.own(game.onStage.on((stage) => {
            if (stage === "menu") this.refresh();
            this.visible = stage === "menu";
        }));
        this.own(part(this.start, UiButton).onClick.subscribe(() => this.play()));
        this.own(part(this.modes, Choice).onPick.on((button) => this.change(() => { this._mode = MODES[button].mode; })));
        this.listen(this.cups, (cup) => { this._cup = cup; });
        this.listen(this.tracks, (track) => { this._track = track; });
        this.listen(this.cars, (car) => { game.progress.car = car; });
    }

    private listen(cards: SceneEntity | null, pick: (name: string) => void): void {
        for (const card of partsIn(cards!, PickCard)) {
            this.own(card.button.onClick.subscribe(() => this.change(() => pick(card.pick))));
        }
    }

    private change(change: () => void): void {
        change();
        this.refresh();
    }

    private refresh(): void {
        const mode = MODES.findIndex(({ mode }) => mode === this._mode);
        part(this.modes, Choice).show(mode);
        part(this.aboutMode, UiText).text = MODES[mode].about;
        this.cups!.active = this._mode === "cup";
        this.tracks!.active = this._mode !== "cup";
        this.showCups();
        this.showTracks();
        this.showCars();
    }

    private showCups(): void {
        const { progress } = this.need(RaceGame);
        for (const card of partsIn(this.cups!, PickCard)) {
            const index = CUPS.findIndex((cup) => cup.name === card.pick), best = progress.cupPlace(card.pick);
            card.show({
                note: best ? `Best place: ${best}` : CUPS[index].place, isChosen: card.pick === this._cup,
                closed: progress.isCupOpen(index) ? undefined : "Needs a podium in the one before",
            });
        }
    }

    private showTracks(): void {
        const { progress, sceneName } = this.need(RaceGame);
        this._track ||= sceneName;
        for (const card of partsIn(this.tracks!, PickCard)) {
            const record = progress.track(card.pick), lap = record.lap ? TimeText.of(record.lap) : "";
            card.show({ note: [Cup.placeOf(card.pick), lap].filter(Boolean).join(" · "), isChosen: card.pick === this._track });
            card.showMedals(record.lapMedal, record.driftMedal);
        }
    }

    private showCars(): void {
        const { progress, garage } = this.need(RaceGame);
        const isOpen = (title: string) => garage.some((car) => car.title === title && progress.medals >= car.medals);
        if (!isOpen(progress.car)) progress.car = garage[0].title;
        part(this.carsLabel, UiText).text = `Car · medals: ${progress.medals}`;
        for (const card of partsIn(this.cars!, PickCard)) {
            const car = garage.find(({ title }) => title === card.pick)!;
            card.show({ note: car.about, isChosen: car.title === progress.car, closed: isOpen(car.title) ? undefined : `Opens with ${car.medals} medals` });
            card.showPaint(car.paint);
        }
    }

    private play(): void {
        const game = this.need(RaceGame), { car } = game.progress;
        if (this._mode !== "cup") return void game.play(new Session(this._mode, this._track, false, car));
        const championship = new Championship(CUPS.findIndex((cup) => cup.name === this._cup)), { scene, reversed } = championship.race;
        void game.play(new Session("cup", scene, reversed, car, championship));
    }
}
