/** The look of the HUD: dark glass, teal and gold. */
export const STYLE = `
.layer { --teal: #26d9bf; --cyan: #2de2ff; --pink: #ff3ea5; --gold: #ffd23f; --fg: #f6f1ff; --muted: #b9b3cd; --line: #3b3352;
  --panel: rgba(12, 9, 24, .72); color: var(--fg); font: 15px/1.4 system-ui, sans-serif; }
.display, .main, .num { font-family: "Arial Black", system-ui, sans-serif; font-weight: 900; letter-spacing: -.02em; }
.top { position: absolute; top: 10px; left: 14px; right: 14px; display: flex; justify-content: space-between; gap: 8px; }
.group { display: flex; gap: 6px; flex-wrap: wrap; }
.chip { padding: 4px 11px; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; font-size: 13px; font-weight: 700; }
button.chip { font-size: 11px; }
.lives { color: var(--pink); } .coins, .big, .time { color: var(--gold); } .name { color: var(--cyan); }
.time.hurry { border-color: var(--pink); color: var(--pink); }
.boss { border-color: var(--pink); } .boss i { font-style: normal; color: var(--pink); letter-spacing: .1em; }
.screen { position: absolute; inset: 0; display: grid; place-content: center; padding: 14px; background: rgba(8, 6, 18, .45); pointer-events: auto; }
.panel { width: min(380px, 92cqw); max-height: 92cqh; overflow: auto; padding: 18px 20px; text-align: center; background: var(--panel); border: 1px solid var(--teal);
  border-radius: 20px; box-shadow: 0 0 30px rgba(38, 217, 191, .3); animation: pop .35s cubic-bezier(.2, 1.6, .4, 1); }
.panel h2 { margin: 0; font-size: 28px; color: var(--gold); text-shadow: 0 0 12px rgba(255, 210, 63, .5); }
.panel .points { font-size: 20px; color: var(--cyan); }
.panel p { margin: 6px 0; color: var(--muted); } .panel .found { color: var(--gold); letter-spacing: .15em; }
.actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 14px; }
.actions button { padding: 8px 15px; border-radius: 12px; border: 1px solid var(--teal); background: rgba(38, 217, 191, .15); }
.actions .main { background: var(--teal); color: #0c0918; }
.switches button { padding: 4px 11px; font-size: 12px; border-color: var(--line); background: transparent; color: var(--muted); }
.switches button.on { border-color: var(--teal); color: var(--fg); }
@keyframes pop { from { transform: scale(.6); opacity: 0; } }
.touch { position: absolute; bottom: 22px; display: grid; place-items: center; touch-action: none; pointer-events: auto; background: var(--panel); border: 2px solid var(--line); color: var(--muted); font-size: 24px; }
.touch.left, .touch.right { width: 84px; height: 84px; } .touch.left { left: 18px; border-radius: 42px 0 0 42px; } .touch.right { left: 102px; border-radius: 0 42px 42px 0; }
.touch.jump { right: 20px; bottom: 46px; width: 78px; height: 78px; border-radius: 50%; border-color: var(--teal); color: var(--teal); }
.touch.run { right: 110px; width: 64px; height: 64px; border-radius: 50%; border-color: var(--pink); color: var(--pink); }
.touch.down { background: rgba(255, 255, 255, .22); }
.map { position: absolute; inset: 0; overflow: auto; padding: 14px; pointer-events: auto; background: linear-gradient(180deg, rgba(8, 6, 18, .7), rgba(8, 6, 18, .25)); }
.map h1 { margin: 0; text-align: center; font-size: clamp(26px, 8cqw, 52px); line-height: 1.1; color: var(--teal); text-shadow: 0 0 20px rgba(38, 217, 191, .6); }
.map .tag { margin: 2px 0 12px; text-align: center; text-shadow: 0 1px 4px #000; }
.worlds { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; max-width: 980px; margin: 0 auto; }
.world { padding: 10px; border: 1px solid var(--line); border-radius: 16px; background: var(--panel); }
.world h2 { margin: 0 0 8px; font-size: 14px; color: var(--w); }
.world:nth-child(3n + 1) { --w: #74d24c; } .world:nth-child(3n + 2) { --w: #b48cff; } .world:nth-child(3n) { --w: #ffb88a; }
.node { width: 100%; margin-bottom: 6px; display: grid; grid-template-columns: auto 1fr auto; gap: 0 8px; align-items: center; text-align: left; padding: 6px 10px; border-radius: 12px;
  border: 1px solid var(--line); background: rgba(12, 9, 24, .6); }
.node .num { color: var(--w); } .node .title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
.node .found { color: var(--gold); letter-spacing: .1em; font-size: 13px; } .node .best { grid-column: 2 / 4; font-size: 11px; color: var(--muted); }
.node.picked { border-color: var(--w); box-shadow: 0 0 0 2px var(--w); } .node.locked { opacity: .45; cursor: not-allowed; }
.map .foot { margin: 12px 0 0; text-align: center; font-size: 12px; color: var(--muted); }
`;

/** The big coins as diamonds, the found ones filled. */
export function diamonds(found: readonly boolean[]): string {
    return found.map((taken) => (taken ? "◆" : "◇")).join("");
}
