import { identify } from "./shazam.js";
import * as spotify from "./spotify.js";
import { checkUpdate } from "./updater.js";

let busy = false;

const setStatus = (status) => chrome.storage.local.set({ status });

function badge(text, color = "#1db954") {
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeText({ text });
}

function notify(title, message) {
  chrome.notifications.create({ type: "basic", iconUrl: "icon.png", title, message });
}

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["USER_MEDIA"],
    justification: "Sekme sesinden şarkı tanımak",
  });
}

// Her denemede ses uzar: 5 sn, 9 sn, 12 sn
async function listen(tabId) {
  const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  await ensureOffscreen();
  const reply = await chrome.runtime.sendMessage({ to: "offscreen", cmd: "start", streamId });
  if (reply?.error) throw new Error(reply.error);
  try {
    for (const seconds of [5, 9, 12]) {
      const part = await chrome.runtime.sendMessage({ to: "offscreen", cmd: "signature", seconds });
      if (part.error) throw new Error(part.error);
      const song = await identify(part.signature);
      if (song) return song;
    }
    return null;
  } finally {
    await chrome.runtime.sendMessage({ to: "offscreen", cmd: "stop" });
  }
}

const getHistory = async () => (await chrome.storage.local.get("history")).history || [];
const sameSong = (a, b) => a.title === b.title && a.artist === b.artist;

async function run(tabId) {
  if (busy) return;
  busy = true;
  badge("…");
  await setStatus({ state: "listening" });
  try {
    const song = await listen(tabId);
    if (!song) {
      await setStatus({ state: "done", message: "Şarkı tanınamadı. Müzik net duyulurken tekrar dene." });
      badge("?", "#888888");
      notify("Tanınamadı", "Müzik net duyulurken tekrar dene.");
      return;
    }
    const history = await getHistory();
    const old = history.find((h) => sameSong(h, song));
    const entry = {
      ...song,
      added: !!old?.added,
      note: old?.added ? old.note : "",
      url: old?.url || "https://open.spotify.com/search/" + encodeURIComponent(`${song.title} ${song.artist}`),
      time: Date.now(),
    };
    await chrome.storage.local.set({ history: [entry, ...history.filter((h) => !sameSong(h, song))].slice(0, 50) });
    await setStatus({ state: "done" });
    badge("♪");
    notify(`${song.title} — ${song.artist}`, entry.added ? "Zaten listende" : "Eklemek için eklenti simgesine bas");
  } catch (e) {
    await setStatus({ state: "done", message: e.message });
    badge("!", "#d33");
    notify("Hata", e.message);
  } finally {
    busy = false;
  }
}

const adding = new Set();

// Popup'taki "Ekle" düğmesi
async function add(time) {
  if (adding.has(time)) return;
  adding.add(time);
  const update = async (changes) =>
    chrome.storage.local.set({ history: (await getHistory()).map((h) => (h.time === time ? { ...h, ...changes } : h)) });
  try {
    const song = (await getHistory()).find((h) => h.time === time);
    if (!song || song.added) return;
    if (!(await spotify.isConnected())) throw new Error("Spotify bağlı değil — ayarlardan bağla");
    const track = await spotify.findTrack(song);
    if (!track) throw new Error("Spotify'da bulunamadı");
    await spotify.addTrack(track.uri);
    await update({ added: true, url: track.external_urls.spotify, note: `"${spotify.PLAYLIST}" listesine eklendi` });
  } catch (e) {
    await update({ note: e.message });
  } finally {
    adding.delete(time);
  }
}

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "tani" && tab) run(tab.id);
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.to !== "background") return;
  if (msg.cmd === "identify") {
    run(msg.tabId);
    reply({});
  } else if (msg.cmd === "add") {
    add(msg.time).then(() => reply({}));
    return true;
  } else if (msg.cmd === "login") {
    spotify.login(msg.clientId).then(() => reply({}), (e) => reply({ error: e.message }));
    return true;
  }
});

// Servis çalışanı yarıda kapandıysa "dinliyor" durumu takılı kalmasın
chrome.alarms.create("update", { delayInMinutes: 1, periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((a) => a.name === "update" && checkUpdate());
chrome.runtime.onStartup.addListener(() => setStatus({ state: "done" }));
chrome.runtime.onInstalled.addListener(() => setStatus({ state: "done" }));
