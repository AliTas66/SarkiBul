import { REPO } from "./config.js";

const newer = (a, b) => {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
};

const getJson = async (url) => (await fetch(url, { cache: "no-store" })).json();

// 1) Diskteki dosyalar güncellendiyse (betik yeni sürümü indirdiyse) eklentiyi yeniden yükle
// 2) GitHub'da daha yeni sürüm varsa popup'ta göster
export async function checkUpdate() {
  const running = chrome.runtime.getManifest().version;
  try {
    const disk = (await getJson(chrome.runtime.getURL("manifest.json"))).version;
    if (disk !== running) return chrome.runtime.reload();
  } catch {}
  if (!REPO) return;
  try {
    const remote = (await getJson(`https://raw.githubusercontent.com/${REPO}/main/manifest.json`)).version;
    await chrome.storage.local.set({ update: newer(remote, running) ? remote : null });
  } catch {}
}
