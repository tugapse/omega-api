import { ClassMetadata, ClassType, Keyboard, QualityProfiles, range, ScriptBehaviour } from "omega-game-engine";

/** Takes the project's next, lighter quality while the game is too slow for this machine. Q: the next one by hand. */
export class QualityKeeper extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "QualityKeeper", type: ClassType.EntityBehaviour, path: "Showcase",
        description: "Measures the frames a second and uses a lighter quality profile when there are too few. Q: the next profile.",
    };

    /** With fewer frames a second than this, a lighter quality is used. */
    @range(10, 60, 1)
    least = 28;
    /** Seconds it looks before it decides. */
    @range(1, 10, 0.5)
    seconds = 3;

    private _auto = true;
    private _frames = 0;
    private _since = 0;

    protected override onStart(): void {
        this._auto = true;
        this.measure(this.seconds);
    }

    override update(): void {
        if (Keyboard.isKeyPressed("q")) {
            this._auto = false;
            this.use((this.level + 1) % QualityProfiles.names.length);
        }
        if (!this._auto || performance.now() < this._since) return;
        this._frames++;
        const time = (performance.now() - this._since) / 1000;
        if (time < this.seconds) return;
        if (this._frames / time < this.least) this.use(this.level + 1);
        // Good enough, or nothing lighter is left.
        else this._auto = false;
    }

    /** The first profile is the best one. */
    private get level(): number {
        return Math.max(QualityProfiles.names.indexOf(QualityProfiles.current ?? ""), 0);
    }

    private use(level: number): void {
        const name = QualityProfiles.names[level];
        if (name) QualityProfiles.use(name);
        else this._auto = false;
        this.measure(2);
    }

    /** Counts again, once `wait` seconds have let the scene settle. */
    private measure(wait: number): void {
        this._frames = 0;
        this._since = performance.now() + wait * 1000;
    }
}
