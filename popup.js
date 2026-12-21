const $ = (id) => document.getElementById(id);

async function remove(time) {
  const { history = [] } = await chrome.storage.local.get("history");
  await chrome.storage.local.set({ history: history.filter((h) => h.time !== time) });
}

async function render() {
  const { status, history = [], update } = await chrome.storage.local.get(["status", "history", "update"]);
  $("update").hidden = !update;
  $("update").textContent = update ? `Yeni sürüm var (${update}); kısa süre içinde kendiliğinden kurulur.` : "";
  const listening = status?.state === "listening";
  $("identify").disabled = listening;
  $("identify").textContent = listening ? "Dinliyor…" : "Şarkıyı tanı";
  $("status").textContent = status?.message || "";
  $("history").replaceChildren(...history.slice(0, 8).map((song) => {
    const li = document.createElement("li");
    const img = document.createElement("img");
    if (song.cover) img.src = song.cover;
    const box = document.createElement("div");
    const link = document.createElement("a");
    link.href = song.url;
    link.target = "_blank";
    link.textContent = `${song.title} — ${song.artist}`;
    const note = document.createElement("div");
    note.className = "muted";
    note.textContent = song.note;
    box.append(link, note);
    const button = document.createElement("button");
    button.textContent = song.added ? "✓" : "Ekle";
    button.disabled = !!song.added;
    button.onclick = () => {
      button.disabled = true;
      button.textContent = "…";
      chrome.runtime.sendMessage({ to: "background", cmd: "add", time: song.time });
    };
    const del = document.createElement("button");
    del.textContent = "✕";
    del.title = "Listeden sil (Spotify'a dokunmaz)";
    del.className = "del";
    del.onclick = () => remove(song.time);
    li.append(img, box, button, del);
    return li;
  }));
}

$("identify").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await chrome.runtime.sendMessage({ to: "background", cmd: "identify", tabId: tab.id });
};
$("version").textContent = "v" + chrome.runtime.getManifest().version;
$("clear").onclick = () => chrome.storage.local.set({ history: [] });
$("settings").onclick = () => chrome.runtime.openOptionsPage();
chrome.storage.onChanged.addListener(render);
chrome.action.setBadgeText({ text: "" });
render();
