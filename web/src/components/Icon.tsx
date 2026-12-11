const PATHS: Record<string, string> = {
  chevron: '<path d="M9 6l6 6-6 6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M4 12l5 5L20 6"/>', checkCircle: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  swap: '<path d="M4 8h16M16 4l4 4-4 4M20 16H4M8 12l-4 4 4 4"/>',
  send: '<path d="M3 11l18-8-8 18-2-8z"/>', speaker: '<path d="M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6M20 6a8 8 0 0 1 0 12"/>',
  backspace: '<path d="M8 5h13v14H8l-6-7zM11 9l6 6M17 9l-6 6"/>', back: '<path d="M20 12H4M10 6l-6 6 6 6"/>',
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  store: '<path d="M4 9l1-5h14l1 5M4 9h16M5 9v11h14V9M9 20v-6h6v6"/>',
  counter: '<rect x="4" y="12" width="16" height="9" rx="2"/><path d="M8 12V8h8v4M9 3h6v5M8 16h.01M12 16h.01M16 16h.01"/>',
  kitchen: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 10h14M9 6v1M9 13v3"/>',
  owner: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>',
  share: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.7 10.7l6.6-4.3M8.7 13.3l6.6 4.3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', warning: '<path d="M12 4l10 17H2zM12 10v4M12 17h.01"/>',
  error: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16h.01"/>',
};
export type IconName = keyof typeof PATHS | (string & {});
export const Icon = ({ name }: { name: IconName }) => <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PATHS[name] || "" }} />;

/** Our own mark: a shopping bag with a voice waveform inside. */
export const Logo = ({ size = 112, bag = "#fff", wave = "#00baf2" }: { size?: number; bag?: string; wave?: string }) => (
  <svg viewBox="0 0 96 96" style={{ width: size, height: size, stroke: "none" }} aria-hidden="true">
    <rect x="20" y="34" width="56" height="48" rx="10" fill={bag} />
    <path d="M34 40C34 14 62 14 62 40" fill="none" stroke={bag} strokeWidth="6" strokeLinecap="round" />
    <path d="M31 53v10M39.5 47v22M48 41v34M56.5 47v22M65 53v10" fill="none" stroke={wave} strokeWidth="4.5" strokeLinecap="round" />
  </svg>
);
