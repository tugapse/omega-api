/** The HUD's CSS. Sizes follow the game view (cqh: a hundredth of its height). */
export const STYLE = `
.layer { font-family: "Trebuchet MS", "Segoe UI", sans-serif; color: #fff8e6; }
.bar { position: absolute; left: 2cqh; top: 2cqh; display: flex; flex-direction: column; gap: 1.2cqh; }
.hearts { display: flex; gap: 0.6cqh; font-size: 4.4cqh; line-height: 1; text-shadow: 0 0.3cqh 0 #00000088; }
.heart { color: #e2344a; }
.heart.empty { color: #3b2228; }
.bag { display: flex; gap: 1.6cqh; font-size: 3cqh; font-weight: bold; text-shadow: 0 0.3cqh 0 #000000aa; }
.bag span[hidden] { display: none; }
.bag .coins::first-letter { color: #f5cf3a; }
.quest { position: absolute; right: 2cqh; top: 2cqh; max-width: 46cqw; padding: 1cqh 1.6cqh; border-radius: 1cqh;
  background: #1c1410cc; border: 0.3cqh solid #c9a24a; font-size: 2.6cqh; }
.quest .title { color: #f5cf3a; font-size: 2cqh; text-transform: uppercase; letter-spacing: 0.2em; }
.prompt { position: absolute; left: 50%; bottom: 4cqh; transform: translateX(-50%); padding: 0.8cqh 1.8cqh; border-radius: 1cqh;
  background: #1c1410cc; font-size: 2.6cqh; white-space: nowrap; }
.prompt b { color: #f5cf3a; }
.toast { position: absolute; left: 50%; top: 14cqh; transform: translateX(-50%); font-size: 3.2cqh; font-weight: bold;
  color: #f5cf3a; text-shadow: 0 0.3cqh 0 #000; transition: opacity 0.4s; }
.dialog { position: absolute; left: 6cqw; right: 6cqw; bottom: 4cqh; min-height: 20cqh; padding: 2cqh 3cqh; border-radius: 1.4cqh;
  background: #1c1410ee; border: 0.4cqh solid #c9a24a; font-size: 3cqh; line-height: 1.4; }
.dialog .speaker { color: #f5cf3a; font-weight: bold; margin-bottom: 0.6cqh; }
.dialog .next { position: absolute; right: 2cqh; bottom: 1.2cqh; font-size: 2.2cqh; color: #c9a24a; }
.help { position: absolute; left: 2cqh; bottom: 2cqh; font-size: 2.2cqh; opacity: 0.75; text-shadow: 0 0.2cqh 0 #000; }
.faint { position: absolute; inset: 0; display: grid; place-items: center; background: #000000aa; font-size: 6cqh; font-weight: bold; }
`;
