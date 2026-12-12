import { useRef, useState } from "react";
import { Icon } from "./Icon";
import { recordWav } from "../lib/audio";

type State = "idle" | "listening" | "processing";
/** Tap to speak, tap again to stop (stops by itself just under the 30 s speech-to-text limit). */
export function MicButton({ onAudio, onError, className = "", id }: { onAudio: (wav: string) => Promise<unknown> | void; onError: (m: string) => void; className?: string; id?: string }) {
  const [state, setState] = useState<State>("idle");
  const release = useRef<(() => void) | null>(null);
  async function click() {
    if (state === "processing") return;
    if (release.current) return release.current();
    const stopped = new Promise<void>((r) => (release.current = r)), timer = setTimeout(() => release.current?.(), 28000);
    setState("listening");
    try { const wav = await recordWav(stopped); release.current = null; setState("processing"); await onAudio(wav); }
    catch (e) { const m = (e as Error).message; onError(/Hold the microphone/.test(m) ? "That was too short. Tap, speak, then tap again." : "Microphone: " + m); }
    finally { clearTimeout(timer); release.current = null; setState("idle"); }
  }
  const label = state === "idle" ? "Tap to speak" : state === "listening" ? "Listening, tap to stop" : "Working on it";
  return <button id={id} className={`mic ${className}`} data-state={state} aria-label={label} onClick={click}>{state === "processing" ? <span className="spinner" /> : <Icon name={state === "listening" ? "stop" : "mic"} />}</button>;
}
