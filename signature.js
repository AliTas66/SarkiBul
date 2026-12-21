// Shazam ses parmak izi (SongRec projesinde belgelenen algoritma).
// Girdi: 16000 Hz, tek kanal, -1..1 aralığında Float32Array.

const HOP = 128, SIZE = 2048, BINS = 1025, HISTORY = 256;
const at = (i) => i & (HISTORY - 1);

const HANN = new Float64Array(SIZE);
for (let i = 0; i < SIZE; i++) HANN[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 1)) / (SIZE + 1));

// Yerinde radix-2 FFT
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + len / 2; k++) {
        const m = k + len / 2;
        const xr = re[m] * cr - im[m] * ci, xi = re[m] * ci + im[m] * cr;
        re[m] = re[k] - xr;
        im[m] = im[k] - xi;
        re[k] += xr;
        im[k] += xi;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
}

export function findPeaks(samples) {
  const ring = new Float64Array(SIZE);
  const ffts = Array.from({ length: HISTORY }, () => new Float64Array(BINS));
  const spread = Array.from({ length: HISTORY }, () => new Float64Array(BINS));
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  const bands = [[], [], [], []];
  let ringPos = 0, frame = 0;

  for (let off = 0; off + HOP <= samples.length; off += HOP) {
    for (let i = 0; i < HOP; i++) {
      ring[ringPos] = Math.max(-32768, Math.min(32767, Math.round(samples[off + i] * 32767)));
      ringPos = (ringPos + 1) % SIZE;
    }
    for (let i = 0; i < SIZE; i++) {
      re[i] = ring[(ringPos + i) % SIZE] * HANN[i];
      im[i] = 0;
    }
    fft(re, im);
    const out = ffts[at(frame)];
    for (let i = 0; i < BINS; i++) out[i] = Math.max((re[i] * re[i] + im[i] * im[i]) / (1 << 17), 1e-10);

    // Tepeleri frekans ve zaman ekseninde yay
    const sp = spread[at(frame)];
    sp.set(out);
    for (let p = 0; p < BINS; p++) {
      if (p < BINS - 2) sp[p] = Math.max(sp[p], sp[p + 1], sp[p + 2]);
      let max = sp[p];
      for (const back of [1, 3, 6]) {
        const former = spread[at(frame - back)];
        former[p] = max = Math.max(former[p], max);
      }
    }
    frame++;
    if (frame >= 46) recognizePeaks(frame, ffts, spread, bands);
  }
  return bands;
}

function recognizePeaks(frame, ffts, spread, bands) {
  const cur = ffts[at(frame - 46)];
  const prev = spread[at(frame - 49)];
  const level = (v) => Math.log(Math.max(1 / 64, v)) * 1477.3 + 6144;

  for (let bin = 10; bin < BINS - 8; bin++) {
    const v = cur[bin];
    if (v < 1 / 64 || v < prev[bin - 1]) continue;

    let neighbor = 0;
    for (const o of [-10, -7, -4, -3, 1, 2, 5, 8]) neighbor = Math.max(neighbor, prev[bin + o]);
    if (v <= neighbor) continue;

    for (const o of [-53, -45, 165, 172, 179, 186, 193, 200, 214, 221, 228, 235, 242, 249]) {
      neighbor = Math.max(neighbor, spread[at(frame + o)][bin - 1]);
    }
    if (v <= neighbor) continue;

    const mag = level(v), before = level(cur[bin - 1]), after = level(cur[bin + 1]);
    const variation = mag * 2 - before - after;
    if (variation <= 0) continue;
    const corrected = bin * 64 + ((after - before) * 32) / variation;
    const hz = corrected * (16000 / 2 / 1024 / 64);

    let band;
    if (hz < 250) continue;
    else if (hz < 520) band = 0;
    else if (hz < 1450) band = 1;
    else if (hz < 3500) band = 2;
    else if (hz <= 5500) band = 3;
    else continue;
    bands[band].push({ pass: frame - 46, mag: Math.trunc(mag), bin: Math.trunc(corrected) });
  }
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function encodeSignature(bands, sampleCount) {
  const u32 = (a, v) => a.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255);
  const body = [];
  bands.forEach((peaks, band) => {
    if (!peaks.length) return;
    const data = [];
    let pass = 0;
    for (const p of peaks) {
      if (p.pass - pass >= 255) {
        data.push(0xff);
        u32(data, p.pass);
        pass = p.pass;
      }
      data.push(p.pass - pass, p.mag & 255, (p.mag >> 8) & 255, p.bin & 255, (p.bin >> 8) & 255);
      pass = p.pass;
    }
    u32(body, 0x60030040 + band);
    u32(body, data.length);
    for (const b of data) body.push(b);
    while (body.length % 4) body.push(0);
  });

  const size = body.length + 8;
  const buf = [];
  for (const v of [0xcafe2580, 0, size, 0x94119c00, 0, 0, 0, (3 << 27) >>> 0, 0, 0,
    sampleCount + 16000 * 0.24, (15 << 19) + 0x40000, 0x40000000, size]) u32(buf, v);
  for (const b of body) buf.push(b);
  const crc = crc32(buf.slice(8));
  for (let i = 0; i < 4; i++) buf[4 + i] = (crc >>> (8 * i)) & 255;
  return new Uint8Array(buf);
}

export function makeSignature(samples) {
  const bytes = encodeSignature(findPeaks(samples), samples.length);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return {
    uri: "data:audio/vnd.shazam.sig;base64," + btoa(bin),
    samplems: Math.round((samples.length / 16000) * 1000),
  };
}
