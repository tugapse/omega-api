import type { LevelGame } from "../flow/LevelGame";
import type { Score } from "../hero/Score";
import type { GoalFlag } from "../level/GoalFlag";
import { diamonds } from "./diamonds";
import { Looks } from "./Looks";
import { Screen } from "./Screen";
import { UiKit } from "./UiKit";

/** How the level ended: at the flag, or without lives. It is made again each time. */
export class EndScreen extends Screen {
    constructor(kit: UiKit, private readonly game: LevelGame, private readonly score: Score, private readonly flag: GoalFlag | undefined) {
        super(kit, "End", { widest: 340 });
    }

    show(won: boolean): void {
        this.kit.clear(this.card);
        if (won) this.fillWon();
        else this.fillLost();
        this.visible = true;
    }

    private fillWon(): void {
        const { kit, card, game } = this, next = game.next;
        this.title(next ? "Level complete!" : "The end!");
        this.points();
        kit.text(card, diamonds(this.score._big), Looks.display(26, Looks.INK.gold));
        kit.text(card, `Flag: +${this.flag?._points ?? 0}`, Looks.body(14, Looks.INK.muted));
        this.first = next ? kit.mainButton(card, "Next level", () => game.openNext()) : kit.mainButton(card, "Map", () => game.openMap());
        kit.button(card, "Start again", () => game.begin(true));
        if (next) kit.button(card, "Map", () => game.openMap());
    }

    private fillLost(): void {
        const { kit, card, game } = this;
        this.title("Game over");
        this.points();
        this.first = kit.mainButton(card, "Start again", () => game.begin(true));
        kit.button(card, "Map", () => game.openMap());
    }

    private points(): void {
        this.kit.text(this.card, `${this.score._points} points`, Looks.display(20, Looks.INK.cyan));
    }
}
