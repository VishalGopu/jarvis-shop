import { forwardRef, useImperativeHandle, useState } from "react";
import { Icon } from "./Icon";

export interface PinPadHandle { reset: () => void }
/** Dots + number pad. Calls onChange with the digits typed so far; also accepts a hardware keyboard. */
export const PinPad = forwardRef<PinPadHandle, { onChange: (v: string) => void; onEnter?: () => void; max?: number }>(({ onChange, onEnter, max = 6 }, ref) => {
  const [v, setV] = useState("");
  const set = (next: string) => { setV(next); onChange(next); };
  const press = (k: string) => set(k === "⌫" ? v.slice(0, -1) : v.length < max ? v + k : v);
  useImperativeHandle(ref, () => ({ reset: () => set("") }));
  return (
    <div className="stack loose" tabIndex={0} autoFocus
      onKeyDown={(e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("⌫"); else if (e.key === "Enter") onEnter?.(); }}>
      <div className="dots" aria-live="polite">{Array.from({ length: max }, (_, i) => <i key={i} className={i < v.length ? "on" : ""} />)}</div>
      <div className="pad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k) => k === "" ? <span key="gap" /> :
          <button key={k} type="button" aria-label={k === "⌫" ? "Delete" : k} onClick={() => press(k)}>{k === "⌫" ? <Icon name="backspace" /> : k}</button>)}
      </div>
    </div>
  );
});
