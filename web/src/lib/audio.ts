import { post } from "./api";

// Mic -> 16 kHz mono WAV (works with Sarvam STT), returned as base64.
export async function recordWav(stopSignal: Promise<void>): Promise<string> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let ctx: AudioContext | undefined, src: MediaStreamAudioSourceNode | undefined, proc: ScriptProcessorNode | undefined, rate = 16000;
  const chunks: Float32Array[] = [];
  try {
    ctx = new AudioContext(); src = ctx.createMediaStreamSource(stream);
    proc = ctx.createScriptProcessor(4096, 1, 1);
    proc.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    src.connect(proc); proc.connect(ctx.destination);
    await stopSignal;
    rate = ctx.sampleRate;
  } finally {
    proc?.disconnect(); src?.disconnect(); stream.getTracks().forEach((t) => t.stop());
    if (ctx) await ctx.close();
  }
  const len = chunks.reduce((s, c) => s + c.length, 0), pcm = new Float32Array(len); let o = 0;
  for (const c of chunks) { pcm.set(c, o); o += c.length; }
  const ratio = rate / 16000, n = Math.floor(len / ratio), out = new Int16Array(n);
  if (n < 3200) throw new Error("Hold the microphone button a little longer and try again.");
  for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, pcm[Math.floor(i * ratio)])) * 0x7fff;
  const buf = new ArrayBuffer(44 + out.length * 2), v = new DataView(buf);
  const w = (p: number, s: string) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + out.length * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, "data"); v.setUint32(40, out.length * 2, true); new Int16Array(buf, 44).set(out);
  let bin = ""; new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

export function say(b64: string | null | undefined, text: string, lang?: string) {
  if (b64) return new Audio("data:audio/wav;base64," + b64).play().catch(() => {});
  if ("speechSynthesis" in window) { const u = new SpeechSynthesisUtterance(text); u.lang = lang || "en-IN"; speechSynthesis.speak(u); }
}
export async function speakText(text: string, lang?: string) {
  try { const r = await post("/api/tts", { text, lang }); say(r.audio, text, lang); } catch { say(null, text, lang); }
}
export function beep() {
  try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.value = 0.2; o.start(); o.stop(a.currentTime + 0.25); } catch { /* audio blocked */ }
}
