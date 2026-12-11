import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { PinPad } from "./PinPad";

/** A modal dialog: bottom sheet on phones, centred on larger screens. onDismiss runs when the person closes it. */
export function Sheet({ onDismiss, kind = "sheet", children }: { onDismiss?: () => void; kind?: "sheet" | "alert"; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const dismiss = useRef(onDismiss); dismiss.current = onDismiss;
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} className={kind}
      onCancel={(e) => { e.preventDefault(); dismiss.current?.(); }}
      onClick={(e) => { if (e.target === ref.current) dismiss.current?.(); }}>
      {kind === "sheet" && <div className="handle" />}
      <div className="body">{children}</div>
    </dialog>
  );
}

type Req =
  | { kind: "confirm"; title: string; text: string; ok: string; done: (v: boolean) => void }
  | { kind: "text"; title: string; label: string; value: string; attrs: Record<string, string>; done: (v: string | null) => void }
  | { kind: "pin"; done: (v: string | null) => void };
interface Dialogs {
  confirm: (title: string, text: string, ok?: string) => Promise<boolean>;
  askText: (title: string, label: string, value?: string, attrs?: Record<string, string>) => Promise<string | null>;
  askPin: () => Promise<string | null>;
}
const Ctx = createContext<Dialogs>(null as unknown as Dialogs);
export const useDialogs = () => useContext(Ctx);

export function DialogHost({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<Req | null>(null);
  const open = useCallback(<T,>(make: (done: (v: T) => void) => Req) => new Promise<T>((res) => setReq(make((v) => { setReq(null); res(v); }))), []);
  const api = useRef<Dialogs>({
    confirm: (title, text, ok = "OK") => open<boolean>((done) => ({ kind: "confirm", title, text, ok, done })),
    askText: (title, label, value = "", attrs = {}) => open<string | null>((done) => ({ kind: "text", title, label, value, attrs, done })),
    askPin: () => open<string | null>((done) => ({ kind: "pin", done })),
  });
  return <Ctx.Provider value={api.current}>{children}{req && <Dialog req={req} />}</Ctx.Provider>;
}

function Dialog({ req }: { req: Req }) {
  const [text, setText] = useState(req.kind === "text" ? req.value : "");
  const [pin, setPin] = useState("");
  if (req.kind === "confirm") return (
    <Sheet kind="alert" onDismiss={() => req.done(false)}>
      <h2 className="title">{req.title}</h2><p className="muted">{req.text}</p>
      <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn tertiary sm" onClick={() => req.done(false)}>Cancel</button><button className="btn sm" onClick={() => req.done(true)}>{req.ok}</button></div>
    </Sheet>
  );
  if (req.kind === "text") return (
    <Sheet onDismiss={() => req.done(null)}>
      <h2 className="title">{req.title}</h2>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); req.done(text); }}>
        <label className="field"><span>{req.label}</span><input autoFocus value={text} onChange={(e) => setText(e.target.value)} {...req.attrs} /></label>
        <button className="btn block">Save</button>
      </form>
    </Sheet>
  );
  return (
    <Sheet onDismiss={() => req.done(null)}>
      <div className="center-col"><h2 className="title">Owner PIN</h2><p className="muted">Sales, menu and settings are protected.</p></div>
      <PinPad onChange={setPin} onEnter={() => pin.length >= 4 && req.done(pin)} />
      <button className="btn block" disabled={pin.length < 4} onClick={() => req.done(pin)}>Unlock</button>
    </Sheet>
  );
}
