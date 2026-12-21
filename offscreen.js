import { makeSignature } from "./signature.js";

let stream, context, chunks = [], total = 0;

async function start(streamId) {
  stop();
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } },
  });
  // Yakalanan sekme susar; sesi hoparlöre geri ver
  context = new AudioContext();
  context.createMediaStreamSource(stream).connect(context.destination);

  // Tanıma için 16 kHz tek kanal kopya
  const recorder = new AudioContext({ sampleRate: 16000 });
  await recorder.audioWorklet.addModule("recorder.js");
  const node = new AudioWorkletNode(recorder, "recorder", { channelCount: 1, channelCountMode: "explicit" });
  node.port.onmessage = (e) => {
    chunks.push(e.data);
    total += e.data.length;
  };
  recorder.createMediaStreamSource(stream).connect(node).connect(recorder.destination);
  context.recorder = recorder;
}

function stop() {
  stream?.getTracks().forEach((t) => t.stop());
  context?.recorder?.close();
  context?.close();
  stream = context = undefined;
  chunks = [];
  total = 0;
}

async function signature(seconds) {
  const needed = seconds * 16000;
  const deadline = Date.now() + (seconds + 5) * 1000;
  while (total < needed) {
    if (Date.now() > deadline) throw new Error("Sekmeden ses alınamadı");
    await new Promise((r) => setTimeout(r, 200));
  }
  const all = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.length;
  }
  const samples = all.subarray(0, needed);
  if (!samples.some((v) => Math.abs(v) > 0.001)) throw new Error("Bu sekmede ses yok");
  return makeSignature(samples);
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.to !== "offscreen") return;
  const job = msg.cmd === "start" ? start(msg.streamId).then(() => ({}))
    : msg.cmd === "signature" ? signature(msg.seconds).then((s) => ({ signature: s }))
    : Promise.resolve(stop()).then(() => ({}));
  job.then(reply, (e) => reply({ error: e.message }));
  return true;
});
