import { ClassMetadata, ClassType, entity, SceneEntity, ScriptBehaviour, UiButton, UiText } from "omega-game-engine";
import { GolfGame } from "../gameplay/GolfGame";
import { clubOf, MAX_PUTT } from "../rules/clubs";
import { metres } from "../rules/outcome";
import { distance } from "../rules/surfaces";
import { part } from "./parts";

/** The club in hand, how far it goes from here, and the buttons to change it. */
export class ClubPicker extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "ClubPicker", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "Shows the club in hand and changes it.",
    };

    @entity(UiButton) previous: SceneEntity | null = null;
    @entity(UiButton) next: SceneEntity | null = null;
    @entity(UiText) clubName: SceneEntity | null = null;
    @entity(UiText) reach: SceneEntity | null = null;

    protected override onStart(): void {
        const change = (step: number) => this.need(GolfGame).parts.controls.onClub.emit(step);
        this.own(part(this.previous, UiButton).onClick.subscribe(() => change(-1)));
        this.own(part(this.next, UiButton).onClick.subscribe(() => change(1)));
    }

    set visible(visible: boolean) {
        this.parent.active = visible;
    }

    refresh(): void {
        const { stance, stage, parts } = this.need(GolfGame), { club, reach } = stance;
        part(this.clubName, UiText).text = clubOf(club).name;
        if (stage !== "aim" || !reach.length) return;
        const farthest = distance(parts.ball.spot, reach[reach.length - 1]);
        part(this.reach, UiText).text = club === "putter" ? `up to ${MAX_PUTT} m` : metres(farthest);
    }
}
