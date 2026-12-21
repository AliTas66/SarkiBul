export async function identify(signature) {
  const id = () => crypto.randomUUID().toUpperCase();
  const url = `https://amp.shazam.com/discovery/v5/tr/TR/android/-/tag/${id()}/${id()}` +
    "?sync=true&webv3=true&sampling=true&connected=&shazamapiversion=v3&sharehub=true&video=v3";
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    body: JSON.stringify({
      timezone: "Europe/Istanbul",
      signature,
      timestamp: Date.now(),
      context: {},
      geolocation: {},
    }),
  });
  if (!res.ok) throw new Error(`Shazam yanıt vermedi (${res.status})`);
  const { track } = await res.json();
  if (!track) return null;
  return {
    title: track.title,
    artist: track.subtitle,
    isrc: track.isrc || "",
    cover: track.images?.coverart || "",
  };
}
