import { ClassMetadata, ClassType } from "omega-game-engine";
import { Save } from "../core/Save";
import { StageName } from "../flow/Stage";
import { BowlingGame } from "../gameplay/BowlingGame";
import { PlayerControls } from "../gameplay/PlayerControls";
import { element } from "./Dom";
import { FinalScreen } from "./FinalScreen";
import { HudBehaviour } from "./HudBehaviour";
import { HudLayer } from "./HudLayer";
import { Messages } from "./Messages";
import { PauseMenu } from "./PauseMenu";
import { Scoreboard } from "./Scoreboard";
import { StartMenu } from "./StartMenu";
import { STYLE } from "./style";
import { SwipeTrail } from "./SwipeTrail";

/** The screens and scores over the lane. It follows the match's signals and never changes the match but through its methods. */
export class BowlingHud extends HudBehaviour {
    static metadata: ClassMetadata = {
        name: "BowlingHud", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "The menu, the scoreboard and the messages of the game.",
    };

    /** The controls are explained until this many balls were thrown on this device. */
    hintThrows = 4;

    protected readonly _style = STYLE;
    private readonly _save = new Save("omega-bowling");
    private _game!: BowlingGame;
    private _trail!: SwipeTrail;

    constructor() {
        super("BowlingHud");
    }

    protected build({ root }: HudLayer): void {
        const game = this._game = this.need(BowlingGame);
        this._trail = new SwipeTrail(root, this.need(PlayerControls));
        const scoreboard = new Scoreboard(root, game);
        const messages = new Messages(root);
        const pauseButton = element("button", {
            class: "pause", text: "II", parent: root, attributes: { "aria-label": "Pause" }, onClick: () => game.setPaused(true),
        });
        const start = new StartMenu(root, this._save, game.parts.colors, (setup) => game.startMatch(setup));
        const pause = new PauseMenu(root, this._save, {
            resume: () => game.setPaused(false), restart: () => game.startMatch(), menu: () => game.openMenu(),
        });
        const final = new FinalScreen(root, this._save, game);

        const showStage = (stage: StageName) => {
            const playing = stage !== "menu" && stage !== "over";
            start.visible = stage === "menu";
            scoreboard.visible = stage !== "menu";
            pauseButton.hidden = !playing;
            messages.thrownVisible = ["approach", "roll", "settle", "result"].includes(stage);
            messages.replayVisible = stage === "replay";
            messages.hintVisible = stage === "aim" && !game.player.cpu && this.throws < this.hintThrows;
            if (stage !== "result") messages.hideResult();
            if (stage === "aim") scoreboard.showTurn();
            if (stage === "over") final.show(); else final.hide();
        };
        this.own(game.onStage.on(showStage));
        this.own(game.onScore.on(() => scoreboard.showScore()));
        this.own(game.onPins.on(() => scoreboard.showPins()));
        this.own(game.onResult.on((result) => messages.showResult(result)));
        this.own(game.onAnnounce.on((text) => messages.announce(text, game.parts.colors.css(game.match.current))));
        this.own(game.onPaused.on((paused) => { pause.visible = paused; }));
        this.own(game.onThrow.on((thrown) => {
            messages.showThrow(thrown);
            if (!game.player.cpu) this._save.set("throws", this.throws + 1);
        }));
        showStage(game.stage);
    }

    private get throws(): number {
        return this._save.get("throws", 0);
    }

    protected override onUpdate(dt: number): void {
        super.onUpdate(dt);
        this._trail?.draw(["aim", "approach"].includes(this._game.stage) && !this._game.player.cpu);
    }
}
