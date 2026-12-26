import { SceneEntity, UiText } from "omega-game-engine";
import type { GolfGame } from "../gameplay/GolfGame";
import { clubOf, MAX_PUTT } from "../rules/clubs";
import { metres } from "../rules/outcome";
import { distance } from "../rules/surfaces";
import { Looks } from "./Looks";
import { fit, sides, UiKit } from "./UiKit";

/** The club in hand, how far it goes from here, and the buttons to change it. */
export class ClubPicker {
    private readonly root: SceneEntity;
    private readonly name: UiText;
    private readonly reach: UiText;

    constructor(kit: UiKit, parent: SceneEntity, private readonly game: GolfGame, change: (step: number) => void) {
        this.root = kit.stack(parent, "Clubs", { direction: "row", gap: 6 }, (rect) => {
            fit(rect);
            rect.anchorTo("bottom-left", { x: 14, y: 20 });
        });
        kit.roundButton(this.root, "‹", 42, () => change(-1));
        const club = kit.stack(this.root, "Club", { gap: 0, padding: sides(10, 6) }, (rect) => {
            rect.size.x = 98;
            rect.fitHeight = true;
        }, Looks.glass(14));
        this.name = kit.text(club, "", Looks.display(14, Looks.INK.fg));
        this.reach = kit.text(club, "", Looks.body(11, Looks.INK.muted));
        kit.roundButton(this.root, "›", 42, () => change(1));
    }

    set visible(visible: boolean) {
        this.root.active = visible;
    }

    refresh(): void {
        const { club, reach } = this.game.stance;
        this.name.text = clubOf(club).name;
        if (this.game.stage !== "aim" || !reach.length) return;
        this.reach.text = club === "putter" ? `up to ${MAX_PUTT} m` : metres(distance(this.game.parts.ball.spot, reach[reach.length - 1]));
    }
}
