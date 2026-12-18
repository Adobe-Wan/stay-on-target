// A stand-in for OBS's WebSocket server (protocol v5) on ws://localhost:4455, so capture can be tested with no OBS.
// The scenes are like AdobeWan's: a 2D scene on air and a VR scene. Set it up before the page loads.
const crypto = require("crypto");

const sha = s => crypto.createHash("sha256").update(s).digest("base64");
const input = (inputName, kind) => ({ inputName, inputKind: kind, unversionedInputKind: kind });
// A pilot with a 2D scene (on air) and a VR scene, like AdobeWan's.
const INPUTS = [
  input("Game Capture 2", "game_capture"), input("SC Window", "window_capture"), input("Overlay", "browser_source"),
  input("Desktop", "monitor_capture"), input("Mic", "wasapi_input_capture"), input("VR View", "window_capture"),
  input("Webcam", "dshow_input"), input("Spare Capture", "game_capture")
];
const SCENES = { "2D": ["SC Window", "Overlay", "Mic"], VR: ["VR View", "Webcam", "Overlay"], Setup: ["Desktop", "Game Capture 2"] };

// A fake OBS. `password` turns on authentication; `image(source)` answers GetSourceScreenshot (null: OBS fails to
// render it). `scenes: null` acts like an OBS that refuses the scene requests. Set it up before the page loads
// (Playwright hooks WebSocket at load); change the options later through obs.set().
async function fakeObs(page, opts = {}) {
  const log = [], o = { password: "", inputs: INPUTS, scenes: SCENES, program: "2D", image: () => null, video: null, transforms: {}, recording: false, ...opts };
  await page.routeWebSocket(/^ws:\/\/localhost:4455\/?$/, ws => {
    const { password, inputs, scenes, program } = o;
    if (o.down) return ws.close({ code: 1006 });
    const salt = "c2FsdA==", challenge = "Y2hhbGxlbmdl";
    ws.send(JSON.stringify({ op: 0, d: { obsWebSocketVersion: "5.5.0", rpcVersion: 1, ...(password ? { authentication: { salt, challenge } } : {}) } }));
    ws.onMessage(raw => {
      const m = JSON.parse(raw);
      log.push(m);
      if (m.op === 1) {
        if (password && m.d.authentication !== sha(sha(password + salt) + challenge)) return ws.close({ code: 4009, reason: "Authentication failed." });
        return ws.send(JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } }));
      }
      if (m.op !== 6) return;
      const reply = (responseData, comment) => ws.send(JSON.stringify({ op: 7, d: { requestType: m.d.requestType, requestId: m.d.requestId,
        requestStatus: { result: !comment, code: comment ? 702 : 100, ...(comment ? { comment } : {}) }, responseData } }));
      const t = m.d.requestType, rd = m.d.requestData || {};
      if (t === "GetInputList") reply({ inputs });
      else if (t === "GetSceneList" && scenes) reply({ currentProgramSceneName: program, scenes: Object.keys(scenes).reverse().map((sceneName, i) => ({ sceneName, sceneIndex: i })) });
      else if (t === "GetSceneItemList" && scenes && scenes[rd.sceneName]) reply({ sceneItems: scenes[rd.sceneName].map((sourceName, i) => ({ sourceName, sceneItemId: i + 1, sourceType: "OBS_SOURCE_TYPE_INPUT", isGroup: false, sceneItemEnabled: true })) });
      else if (t === "GetVideoSettings" && o.video) reply(o.video);
      else if (t === "GetSceneItemTransform" && scenes && o.transforms[scenes[rd.sceneName][rd.sceneItemId - 1]]) reply({ sceneItemTransform: o.transforms[scenes[rd.sceneName][rd.sceneItemId - 1]] });
      else if (t === "GetRecordStatus") reply({ outputActive: o.recording });
      else if (t === "GetStreamStatus") reply({ outputActive: false });
      else if (t === "GetSourceScreenshot") { const data = o.image(rd.sourceName); reply(data ? { imageData: data } : undefined, data ? null : "Failed to render screenshot."); }
      else reply(undefined, "Unsupported");
    });
  });
  const shotReqs = () => log.filter(m => m.op === 6 && m.d.requestType === "GetSourceScreenshot").map(m => m.d.requestData);
  return { log, set: v => Object.assign(o, v), shots: () => shotReqs().map(r => r.sourceName), widths: () => shotReqs().map(r => r.imageWidth) };
}
// A small JPEG of one color, made by the page itself.
const jpeg = (page, color) => page.evaluate(c => { const cv = document.createElement("canvas"); cv.width = 64; cv.height = 36; const g = cv.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, 64, 36); return cv.toDataURL("image/jpeg"); }, color);

module.exports = { fakeObs, jpeg };
