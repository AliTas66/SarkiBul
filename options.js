import * as spotify from "./spotify.js";

const $ = (id) => document.getElementById(id);
const say = (text) => ($("state").textContent = text);

async function render() {
  const { clientId = "" } = await chrome.storage.local.get("clientId");
  $("clientId").value = clientId;
  if (await spotify.isConnected()) say("Spotify bağlı ✓");
}

$("redirect").textContent = spotify.redirectUri();

$("connect").onclick = async () => {
  const clientId = $("clientId").value.trim();
  if (!/^[0-9a-f]{32}$/i.test(clientId)) return say("Client ID 32 karakter olmalı.");
  await chrome.storage.local.set({ clientId });
  say("Bağlanıyor…");
  const reply = await chrome.runtime.sendMessage({ to: "background", cmd: "login", clientId });
  if (reply.error) say(reply.error);
  else render();
};

render();
