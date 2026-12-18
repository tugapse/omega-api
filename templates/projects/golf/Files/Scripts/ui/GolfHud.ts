import { ClassMetadata, ClassType } from "omega-game-engine";
import { Save } from "../core/Save";
import { StageName } from "../flow/Stage";
import { GolfGame } from "../gameplay/GolfGame";
import { ClubPicker } from "./ClubPicker";
import { CourseOverlay } from "./CourseOverlay";
import { element } from "./Dom";
import { FinalScreen } from "./FinalScreen";
import { HoleBar } from "./HoleBar";
import { HudBehaviour } from "./HudBehaviour";
import { HudLayer } from "./HudLayer";
import { Messages } from "./Messages";
import { PauseMenu } from "./PauseMenu";
import { PowerBar } from "./PowerBar";
import { ScoreCard } from "./ScoreCard";
import { StartMenu } from "./StartMenu";
import { STYLE } from "./style";

/** The screens and numbers over the course. It follows the game's signals and never changes the game but through its methods. */
export class GolfHud extends HudBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfHud", type: ClassType.EntityBehaviour, path: "Golf",
        description: "The menu, the scores and the messages of the game.",
    };

    /** The controls are explained until this many shots were played on this device. */
    hintShots = 3;

    protected readonly _style = STYLE;
    private readonly _save = new Save("omega-golf");
    private _game!: GolfGame;
    private _overlay!: CourseOverlay;
    private _bar!: HoleBar;
    private _clubs!: ClubPicker;

    constructor() {
        super("GolfHud");
    }

    protected build({ root }: HudLayer): void {
        const game = this._game = this.need(GolfGame), { colors, controls } = game.parts;
        this._overlay = new CourseOverlay(root, game);
        this._bar = new HoleBar(root, game);
        this._clubs = new ClubPicker(root, game, (step) => controls.onClub.emit(step));
        const power = new PowerBar(root), messages = new Messages(root);
        const map = element("button", { class: "map display", text: "Map", parent: root, onClick: () => controls.onMap.emit() });
        const pauseButton = element("button", {
            class: "pause", text: "II", parent: root, attributes: { "aria-label": "Pause" }, onClick: () => game.setPaused(true),
        });
        const start = new StartMenu(root, this._save, colors, (setup) => game.startRound(setup));
        const card = new ScoreCard(root, game), final = new FinalScreen(root, this._save, game);
        const pause = new PauseMenu(root, this._save, {
            resume: () => game.setPaused(false), restart: () => game.restart(), menu: () => game.openMenu(),
        });

        const showStage = (stage: StageName) => {
            const playing = !["menu", "card", "over"].includes(stage), aiming = stage === "aim" && !game.player.cpu;
            start.visible = stage === "menu";
            this._bar.visible = playing;
            this._clubs.visible = playing && stage !== "intro";
            pauseButton.hidden = !playing;
            map.hidden = !aiming;
            messages.introVisible = stage === "intro";
            messages.hintVisible = aiming && this.shots < this.hintShots;
            if (stage === "intro") this.introduce(messages);
            if (stage !== "result") messages.hideResult();
            if (stage === "card") card.show(); else card.hide();
            if (stage === "over") final.show(); else final.hide();
            power.show(null, game.stance.club);
        };
        this.own(game.onStage.on(showStage));
        this.own(game.stance.onChange.on(() => power.show(game.stance.power, game.stance.club)));
        this.own(game.onResult.on((result) => messages.showResult(result)));
        this.own(game.onAnnounce.on((text) => messages.announce(text, colors.css(game.match.current))));
        this.own(game.onPaused.on((paused) => { pause.visible = paused; }));
        this.own(game.onMap.on((shown) => map.classList.toggle("on", shown)));
        this.own(game.onHit.on(() => { if (!game.player.cpu) this._save.set("shots", this.shots + 1); }));
        showStage(game.stage);
    }

    private introduce(messages: Messages): void {
        const { match, round, parts } = this._game, { hole } = parts;
        if (match.scoring === "points") return messages.showIntro("Driving range", "Practice", "Aim for the rings");
        if (match.scoring === "metres") return messages.showIntro(`Challenge ${match.turn + 1} of ${match.turns}`, hole.title, "The nearest to the flag");
        messages.showIntro(`${round.mode.turnName} ${hole.number.value}`, hole.title, `Par ${hole.par.value} · ${Math.round(hole.length)} m`);
    }

    private get shots(): number {
        return this._save.get("shots", 0);
    }

    protected override onUpdate(dt: number): void {
        super.onUpdate(dt);
        if (!this._game || this._game.stage === "menu") return;
        this._bar.refresh();
        this._clubs.refresh();
        this._overlay.draw(dt);
    }
}
