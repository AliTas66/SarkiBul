// Spotify Web API, PKCE ile (gizli anahtar gerekmez).
const SCOPES = "playlist-read-private playlist-modify-private playlist-modify-public";

const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export const redirectUri = () => chrome.identity.getRedirectURL();

async function tokenRequest(params) {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.error || "Spotify girişi başarısız");
  return data;
}

async function saveToken(data, oldRefresh) {
  await chrome.storage.local.set({
    token: {
      access: data.access_token,
      refresh: data.refresh_token || oldRefresh,
      expires: Date.now() + (data.expires_in - 60) * 1000,
    },
  });
}

export async function login(clientId) {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(64)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const url = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri(),
    scope: SCOPES,
    code_challenge_method: "S256",
    code_challenge: challenge,
    state,
  });
  const back = new URL(await chrome.identity.launchWebAuthFlow({ url, interactive: true }));
  if (back.searchParams.get("state") !== state) throw new Error("Geçersiz yanıt");
  const code = back.searchParams.get("code");
  if (!code) throw new Error(back.searchParams.get("error") || "İzin verilmedi");
  await saveToken(await tokenRequest({
    client_id: clientId,
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(),
    code_verifier: verifier,
  }));
}

async function accessToken() {
  const { token, clientId } = await chrome.storage.local.get(["token", "clientId"]);
  if (!token) return null;
  if (Date.now() < token.expires) return token.access;
  const data = await tokenRequest({ client_id: clientId, grant_type: "refresh_token", refresh_token: token.refresh });
  await saveToken(data, token.refresh);
  return data.access_token;
}

async function api(path, method = "GET", body) {
  const access = await accessToken();
  if (!access) throw new Error("Spotify bağlı değil");
  const res = await fetch("https://api.spotify.com/v1" + path, {
    method,
    headers: { Authorization: "Bearer " + access, ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try { message = JSON.parse(text).error.message; } catch {}
    throw new Error(`Spotify ${res.status}: ${message}`);
  }
  try { return JSON.parse(text); } catch { return null; }
}

export const isConnected = async () => !!(await chrome.storage.local.get("token")).token;

export const PLAYLIST = "1";

// "1" adlı listeyi bul, yoksa oluştur
async function playlistId() {
  const me = await api("/me");
  for (let offset = 0; ; offset += 50) {
    const page = await api(`/me/playlists?limit=50&offset=${offset}`);
    const found = page.items.find((l) => l && l.name === PLAYLIST && (l.owner.id === me.id || l.collaborative));
    if (found) return found.id;
    if (!page.next) break;
  }
  return (await api("/me/playlists", "POST", { name: PLAYLIST, public: false })).id;
}

async function search(q) {
  const data = await api("/search?" + new URLSearchParams({ q, type: "track", limit: "1" }));
  return data.tracks.items[0];
}

// Önce ISRC (birebir kayıt), bulunamazsa ad + sanatçı
export async function findTrack({ isrc, title, artist }) {
  return (isrc && (await search(`isrc:${isrc}`))) || (await search(`${title} ${artist}`)) || null;
}

export async function addTrack(uri) {
  await api(`/playlists/${await playlistId()}/items`, "POST", { uris: [uri] });
}
