"use strict";
// Kevin Kern, In the Enchanted Garden (1996). Every id is the official "Kevin Kern - Topic" upload.
const SONGS = [
  ["jnBnhT4UiMc", "走過綠意", "Through the Arbor", 226],
  ["dYL-LfQSR9U", "日晷儀夢", "Sundial Dreams", 287],
  ["-lQENTkiUqg", "魔法花園", "The Enchanted Garden", 415],
  ["2jY_bFM8Tlg", "蝴蝶", "Butterfly", 175],
  ["foPU9iWAffU", "草帽", "Straw Hats", 255],
  ["lRwRY-euOMY", "另一個境界", "Another Realm", 303],
  ["WdmpgAdgSuw", "睡蓮", "Water Lilies", 258],
  ["ZbfuBE0edfY", "仙女的翅膀", "Fairy Wings", 270],
  ["0wLyYXfqckQ", "紙雲", "Paper Clouds", 188],
  ["WbhHw-Q-UA4", "雨後", "After the Rain", 251],
].map(([id, zh, en, sec]) => ({ id, zh, en, sec }));
const SHARP_AFTER = new Set([0, 1, 3, 4, 5, 7, 8]); // C D E F G A B C D E
const PLAY = "M7 4v16l13-8z", PAUSE = "M6 4h4.5v16H6zM13.5 4H18v16h-4.5z";

const $ = id => document.getElementById(id);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const store = {
  get() { try { return JSON.parse(localStorage.getItem("green-piano")) || {}; } catch { return {}; } },
  set(v) { try { localStorage.setItem("green-piano", JSON.stringify(v)); } catch {} },
};

const saved = store.get();
let index = SONGS[saved.index] ? saved.index : 0;
let at = saved.at > 0 && saved.at < SONGS[index].sec - 8 ? saved.at : 0;
let repeat = saved.repeat === true;
let awake = saved.awake !== false;
let yt = null, ready = false, wantPlay = false, playing = false, started = false;
let saving = false, dragging = false, failures = 0, watchdog = 0, loadedAt = 0;

/* ---------- drawing ---------- */
$("keys").innerHTML = SONGS.map((s, n) => `<li class="${SHARP_AFTER.has(n) ? "sharp" : ""}"><button type="button" data-n="${n}">
  <i></i><span><b>${s.zh}</b><small>${s.en}，${clock(s.sec)}</small></span></button></li>`).join("");

const duration = () => (started && yt.getDuration()) || SONGS[index].sec;
function drawTime() {
  const d = duration();
  $("seek").max = Math.floor(d);
  if (!dragging) $("seek").value = at;
  const v = +$("seek").value;
  $("seek").style.setProperty("--p", `${v / d * 100}%`);
  $("seek").setAttribute("aria-valuetext", `${clock(v)}，全長 ${clock(d)}`);
  $("cur").textContent = clock(v);
  $("dur").textContent = clock(d);
}
function draw() {
  const s = SONGS[index], on = playing || wantPlay;
  $("zh").textContent = s.zh;
  $("en").textContent = s.en;
  $("playIcon").setAttribute("d", on ? PAUSE : PLAY);
  $("playText").textContent = on ? "暫停" : "播放";
  $("play").classList.toggle("wait", wantPlay && !playing);
  $("repeat").setAttribute("aria-pressed", repeat);
  $("awake").setAttribute("aria-pressed", awake);
  document.body.classList.toggle("playing", playing);
  document.title = playing ? `${s.zh}｜綠鋼琴` : "綠鋼琴";
  for (const b of $("keys").querySelectorAll("button")) {
    const n = +b.dataset.n, here = n === index;
    here ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current");
    b.querySelector("i").innerHTML = here
      ? '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="4" width="4" height="15"/><rect x="8" y="1" width="4" height="18"/><rect x="15" y="7" width="4" height="12"/></svg>'
      : n + 1;
  }
  $("saverText").textContent = s.zh;
  if (saving && !on) wake();
  drawTime();
}
const say = text => { $("msg").textContent = text; if (text) wake(); };
const save = () => store.set({ index, at: Math.floor(at), repeat, awake });

/* ---------- playing ---------- */
function expectSound() {
  wantPlay = true;
  clearTimeout(watchdog);
  // Some phones only accept the very first play as a tap on the YouTube picture itself.
  watchdog = setTimeout(() => {
    if (playing || !wantPlay) return;
    if (!navigator.onLine) say("現在沒有網路，連上之後再按播放。");
    else if (!ready) say("YouTube 還沒連上，請稍等，或關掉重開一次。");
    else if (yt.getPlayerState() !== YT.PlayerState.BUFFERING) { wantPlay = false; say("還沒有聲音嗎？點一下上面的畫面就會開始。"); draw(); }
    else say("網路有點慢，正在載入。");
  }, 5000);
}
function choose(n, from = 0) {
  index = (n + SONGS.length) % SONGS.length;
  at = from;
  started = false;
  playing = false;
  loadedAt = Date.now();
  say("");
  expectSound();
  if (ready) yt.loadVideoById({ videoId: SONGS[index].id, startSeconds: at });
  save();
  draw();
}
function toggle() {
  say("");
  if (playing || wantPlay) {
    wantPlay = false;
    clearTimeout(watchdog);
    if (ready) yt.pauseVideo();
  } else {
    expectSound();
    if (ready) yt.playVideo();
  }
  draw();
}
function seek(to) {
  at = to;
  if (ready && started) yt.seekTo(at, true);
  else if (ready && !wantPlay) yt.cueVideoById({ videoId: SONGS[index].id, startSeconds: at });
  save();
  drawTime();
}

function onState({ data }) {
  const S = YT.PlayerState;
  if (data === S.PLAYING) {
    clearTimeout(watchdog);
    playing = started = true;
    wantPlay = false;
    failures = 0;
    say("");
    keepAwake();
  } else if (data === S.PAUSED) {
    playing = wantPlay = false;
    at = yt.getCurrentTime();
    save();
    keepAwake();
  } else if (data === S.ENDED) {
    if (Date.now() - loadedAt < 1500) return; // stale event from the previous song
    return choose(repeat ? index : index + 1);
  }
  draw();
}
function onError() {
  clearTimeout(watchdog);
  playing = wantPlay = false;
  if (++failures >= SONGS.length) { say("你所在的地區目前播不了這張專輯。"); return draw(); }
  const name = SONGS[index].zh;
  choose(index + 1);
  say(`〈${name}〉現在播不了，換下一首。`);
}

window.onYouTubeIframeAPIReady = () => {
  yt = new YT.Player("player", {
    width: "100%", height: "100%", videoId: SONGS[index].id,
    playerVars: { controls: 0, playsinline: 1, rel: 0, fs: 0, disablekb: 1, start: Math.floor(at), origin: location.origin },
    events: {
      onReady() {
        ready = true;
        yt.getIframe().title = "YouTube 播放畫面";
        // A song may have been picked while YouTube was still loading.
        if (wantPlay) yt.loadVideoById({ videoId: SONGS[index].id, startSeconds: at });
        document.documentElement.dataset.ready = "1";
      },
      onStateChange: onState,
      onError,
      onAutoplayBlocked() { wantPlay = false; clearTimeout(watchdog); say("點一下上面的畫面就會開始。"); draw(); },
    },
  });
};
const api = document.createElement("script");
api.src = "https://www.youtube.com/iframe_api";
api.onerror = () => { wantPlay = false; say("連不上 YouTube。檢查網路後，關掉重開一次。"); draw(); };
document.head.append(api);

let tick = 0;
setInterval(() => {
  if (!playing) return;
  at = yt.getCurrentTime();
  drawTime();
  if (++tick % 10 === 0) save();
}, 500);
addEventListener("pagehide", save);

/* ---------- screen stays on, since YouTube goes silent when a phone locks ---------- */
let lock = null, asking = false;
async function keepAwake() {
  const need = () => awake && playing && document.visibilityState === "visible";
  if (asking) return;
  asking = true;
  try {
    if (need() && !lock) {
      lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => { lock = null; });
    }
    if (!need() && lock) await lock.release(); // also covers a pause while the request was pending
  } catch { /* low battery mode may refuse */ }
  asking = false;
}
if (!("wakeLock" in navigator)) $("awake").hidden = true;
document.addEventListener("visibilitychange", keepAwake);

/* ---------- screen saver: black, with the small YouTube picture always drifting (no OLED burn-in) ---------- */
const SAVER_AFTER = 60000, themeColor = document.querySelector("meta[name=theme-color]");
let touchedAt = Date.now(), guard = 0, mouse = "", scrolled = 0;
function sleep() {
  saving = true;
  scrolled = scrollY;
  clearTimeout(guard);
  document.body.classList.add("saver", "guard");
  themeColor.content = "#000000";
}
function wake() {
  touchedAt = Date.now();
  if (!saving) return;
  saving = false;
  document.body.classList.remove("saver");
  scrollTo(0, scrolled);
  themeColor.content = "#0d3b2a";
  release();
}
// "guard" keeps everything inert until the waking tap is over, so it never presses a button.
function release() {
  clearTimeout(guard);
  guard = setTimeout(() => document.body.classList.remove("guard"), 400);
}
setInterval(() => {
  if (playing && !saving && !$("sheet").open && Date.now() - touchedAt >= SAVER_AFTER) sleep();
}, 1000);
addEventListener("pointerdown", () => { const was = saving; wake(); if (was) clearTimeout(guard); }, true);
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => { if (!saving && document.body.classList.contains("guard")) release(); }, true);
addEventListener("pointermove", e => {
  const here = `${e.screenX},${e.screenY}`; // browsers also send moves when only the page moved
  if (here !== mouse) { mouse = here; wake(); }
}, true);
for (const type of ["keydown", "wheel"]) addEventListener(type, wake, { capture: true, passive: true });

/* ---------- controls ---------- */
$("play").onclick = toggle;
$("prev").onclick = () => choose(index - 1);
$("next").onclick = () => choose(index + 1);
$("keys").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  +b.dataset.n === index ? toggle() : choose(+b.dataset.n);
};
$("repeat").onclick = () => { repeat = !repeat; save(); draw(); };
$("awake").onclick = () => { awake = !awake; save(); draw(); keepAwake(); };
$("seek").oninput = () => { dragging = true; drawTime(); };
$("seek").onchange = () => { dragging = false; seek(+$("seek").value); };
addEventListener("keydown", e => {
  if (e.code !== "Space" || e.target.closest("button,input,a,dialog")) return;
  e.preventDefault();
  toggle();
});

/* ---------- install ---------- */
const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const line = /\bLine\//.test(ua), inApp = line || /FBAN|FBAV|Instagram|Threads|MicroMessenger/.test(ua);
const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let installPrompt = null;
$("install").hidden = installed;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; });
addEventListener("appinstalled", () => { $("install").hidden = true; });

function steps() {
  if (line) return ["按下面的「用瀏覽器打開」", "在新開的畫面再按一次「裝到桌面」"];
  if (inApp) return ["點畫面角落的「⋯」", "選「在瀏覽器開啟」", "在新開的畫面再按一次「裝到桌面」"];
  if (ios) return ["點瀏覽器的「分享」（方框加向上箭頭；沒看到就先點「⋯」）", "往下滑，點「加入主畫面」", "點「加入」"];
  if (/Android/.test(ua)) return ["點瀏覽器角落的「⋮」", "點「加到主畫面」或「安裝應用程式」", "點「安裝」"];
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return ["點最上方選單的「檔案」", "點「加入 Dock」", "點「加入」"];
  return ["看網址列右邊，點「安裝」圖示（螢幕加向下箭頭）", "點「安裝」"];
}
$("install").onclick = async () => {
  if (installPrompt) {
    const p = installPrompt;
    installPrompt = null;
    return p.prompt();
  }
  $("steps").innerHTML = steps().map(s => `<li>${s}</li>`).join("");
  $("external").hidden = !line;
  $("external").href = "?openExternalBrowser=1"; // LINE opens such links in the phone's own browser
  $("sheet").showModal();
};
$("close").onclick = () => $("sheet").close();
$("sheet").onclick = e => { if (e.target === $("sheet")) $("sheet").close(); };

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
draw();
