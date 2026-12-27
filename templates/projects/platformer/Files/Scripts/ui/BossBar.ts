import { ClassMetadata, ClassType, entity, header, SceneEntity, ScriptBehaviour, UiProgress, UiText } from "omega-game-engine";
import { Boss } from "../enemies/Boss";
import { BOSS } from "../rules/bosses/boss";
import { part } from "./parts";

/** The name of the boss and the hits it still takes. It is seen only during a fight. */
export class BossBar extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "BossBar", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Shows the boss and the hits it still takes, during a fight.",
    };

    @header("Parts")
    @entity box: SceneEntity | null = null;
    @entity(UiText) bossName: SceneEntity | null = null;
    @entity(UiProgress) hitsLeft: SceneEntity | null = null;

    protected override onStart(): void {
        part(this.hitsLeft, UiProgress).max = BOSS.hits;
    }

    override update(): void {
        const boss = this.find(Boss);
        this.box!.active = !!boss?.fighting;
        if (!boss?.fighting) return;
        part(this.bossName, UiText).text = boss.title;
        part(this.hitsLeft, UiProgress).value = boss._state.hits;
    }
}
