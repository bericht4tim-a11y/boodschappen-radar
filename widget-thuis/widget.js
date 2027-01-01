// Thuis: Tims homepagina in een widget. Een geplande taak schrijft data.json elke ochtend.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const P = (light, dark) => ({ light, dark });
const S = system({ ground: P("#16301F", "#0F2016"), well: P("#22452F", "#18301F"), ink: P("#EEF6E8", "#E8F1E2"), gray: P("#EEF6E8BF", "#E8F1E2B8"), accent: P("#C6F432", "#B4E22A"), muted: P("#EEF6E8A8", "#E8F1E29E") });
const { t, second, hero, box, root } = S;
const ACC = S.accent, OPEN = { color: S.accent, opacity: 0.25 };
const DAY = 86400000, OLD = 2 * DAY + 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const THUIS = "https://claude.ai/artifact/2MeNSdtnTkPHUFtbutL7sU";
// One tint and icon per module, like the tiles on Thuis.
const MOD = { boodschappen: ["shopping-cart", "#F2795F"], vanavond: ["fork-knife", "#F2C14E"], afval: ["trash", "#7BD66A"], voorraad: ["package", "#7FB2FF"],
  mail: ["envelope", "#F59CC8"], codes: ["tag", "#5FD3D0"], financien: ["coins", "#C6F432"] };
const text = v => (typeof v === "string" ? v.trim() : "");
const num = v => (Number.isFinite(v) ? v : 0);
const safe = u => (typeof u === "string" && /^https:\/\//.test(u) ? u : "");

const tile = (key, size) => { const [name, color] = MOD[key] || ["house", "#C6F432"];
  return Icon(name, { font: size > 32 ? 20 : 17, style: "fill", color: "#13261A", width: size, height: size, background: color, cornerRadius: size > 32 ? 12 : 10 }); };
const plates = (done, goal, h) => HStack({ spacing: 5 }, Array.from({ length: Math.min(goal, 7) }, (_, i) => Capsule({ fill: i < done ? ACC : OPEN, width: Math.round(h / 3), height: i < 2 ? h : h * 0.82 })));

widget = {
  layout: 2,
  initialState: { at: 0, gymDone: 0, gymGoal: 4, gymSay: "", gymWarn: false, rows: [], alerts: [] },
  refreshMinutes: 60,
  async load(ctx) {
    const d = storage.get("data", null), at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN, s = ctx.state;
    s.at = isNaN(at) ? 0 : at;
    s.gymDone = num(d?.gymDone); s.gymGoal = num(d?.gymGoal) || 4; s.gymSay = text(d?.gymSay); s.gymWarn = d?.gymWarn === true;
    s.rows = (d && Array.isArray(d.rows) ? d.rows : []).filter(r => r && text(r.title) && text(r.value)).slice(0, 10)
      .map(r => ({ key: text(r.key), title: text(r.title), value: text(r.value), note: text(r.note), link: safe(r.link), alert: r.alert === true }));
    s.alerts = (d && Array.isArray(d.alerts) ? d.alerts : []).map(text).filter(Boolean).slice(0, 4);
  },
  timeline(ctx) { return [{ at: ctx.state.at + OLD, state: {} }]; },
  render(ctx) { return view(ctx); },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: Math.min(ctx.state.gymDone, ctx.state.gymGoal), min: 0, max: ctx.state.gymGoal || 4, label: "Gym", valueLabel: String(ctx.state.gymDone), style: "circularCapacity" }),
    rectangular: ctx => { const s = ctx.state, r = s.rows.find(x => x.key === "vanavond");
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(s.at ? "Gym " + s.gymDone + " van " + s.gymGoal : "Thuis", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        Text(s.at ? s.gymSay : "Wacht op de eerste run", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(s.alerts[0] || (r ? "Vanavond: " + r.value : ""), { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary" })); },
    inline: ctx => Text(ctx.state.at ? "Gym " + ctx.state.gymDone + "/" + ctx.state.gymGoal + (ctx.state.alerts.length ? " · " + ctx.state.alerts.length + " let op" : "") : "Thuis"),
  },
};
// Each family its own plan. Rows: medium shows value over title; large and up title · value over note.
const view = ctx => {
  const s = ctx.state, f = ctx.family, base = { ...root, align: "leading", spacing: 0 }, gap = m => Spacer({ minLength: m });
  const has = s.at > 0, old = has && ctx.now - s.at >= OLD, warn = s.gymWarn, frac = s.gymDone + "/" + s.gymGoal;
  const rows = [...s.rows.filter(r => r.alert), ...s.rows.filter(r => !r.alert)];
  const priv = r => r.key === "financien" || r.key === "mail";
  const mark = r => r.alert ? Icon("warning-circle", { font: 17, style: "fill", color: ACC, label: "Vraagt aandacht" }) : null;
  const sayText = z => t(has ? s.gymSay || "Gym deze week" : "Wacht op de eerste run", z, warn ? "semibold" : "regular", { color: warn ? S.ink : S.gray, ...LEFT });
  const age = z => HStack({ spacing: 4, maxWidth: "infinity" }, second("Bijgewerkt", z, { fixedSize: true }), Text({ date: s.at, style: "relative", font: z, color: S.gray, lineLimit: 1, minScale: 0.7, ...LEFT }));
  const empty = VStack({ spacing: 6, ...FULL, frameAlign: "center" }, Icon("house", { font: 28, style: "fill", color: ACC }), second(has ? "Alles rustig" : "Nog leeg", 15));
  const LABEL = { boodschappen: "Open boodschappen", vanavond: "Open recepten", afval: "Open afvalkalender", voorraad: "Open voorraad", mail: "Open mail", codes: "Open kortingscodes", financien: "Open financiën" };
  const link = (r, kid) => Link(r.link || THUIS, { label: LABEL[r.key] || "Open Thuis" }, kid);
  if (f === "small") {
    const h = ctx.height - 68;
    const one = r => VStack({ align: "leading", spacing: 4, height: h, ...LEFT, frameAlign: "topLeading" }, t(r.title, 13, "regular", { color: S.gray, ...LEFT }),
      t(r.value, 15, "semibold", { ...LEFT, privacy: priv(r) }), gap(0), r.note ? second(r.note, 13, { lineLimit: 2, ...LEFT, privacy: priv(r) }) : null);
    const gymRow = { key: "gym", title: "Gym deze week", value: s.gymDone + " van " + s.gymGoal, note: old ? "Gegevens zijn oud" : s.gymSay };
    return VStack({ ...base, padding: { horizontal: 4, bottom: 4 } }, rows.length ? List({ id: "rows", spacing: 0 }, Header({ height: 32 }, t("Thuis", 15, "semibold", { ...LEFT, minScale: 0.9 })), [gymRow, ...rows].map(one)) : empty);
  }
  if (f === "medium") {
    const h = (ctx.height - 72) / 2;
    const one = r => link(r, HStack({ spacing: 12, height: h, ...LEFT }, tile(r.key, 28), VStack({ align: "leading", spacing: 4, ...LEFT }, t(r.value, 13, "semibold", { ...LEFT, privacy: priv(r) }), second(r.title, 13, LEFT)), mark(r)));
    return HStack({ ...base, align: "top", spacing: 12 },
      Link(THUIS + "#lockedin", { label: "Open Locked in" }, VStack({ align: "leading", spacing: 0, width: 104, maxHeight: "infinity" }, hero("Gym", has ? frac : "–", 28), gap(4),
        t(has ? s.gymSay : "Nog leeg", 15, warn ? "semibold" : "regular", { color: warn ? S.ink : S.gray, lineLimit: 2, height: 40, frameAlign: "topLeading" }), gap(4), has ? plates(s.gymDone, s.gymGoal, 18) : null)),
      VStack({ spacing: 0, ...FULL }, rows.length ? List({ id: "rows", spacing: 0 }, Header({ height: 32 }, t(old ? "Oud" : "Thuis", 15, "semibold", { ...LEFT, minScale: 0.9 })), rows.map(one)) : empty));
  }
  const top = Link(THUIS + "#lockedin", { label: "Open Locked in" }, HStack({ align: "top", spacing: 12, height: 84 }, VStack({ align: "leading", spacing: 0, ...LEFT }, hero("Gym deze week", has ? s.gymDone + " van " + s.gymGoal : "–", 34), gap(4), old ? age(15) : sayText(15)),
    has ? plates(s.gymDone, s.gymGoal, 40) : null));
  const bigRow = (r, h) => link(r, HStack({ spacing: 12, height: h, ...LEFT }, tile(r.key, 36), VStack({ align: "leading", spacing: 4, ...LEFT },
    t(r.title + " · " + r.value, 13, "semibold", { ...LEFT, privacy: priv(r) }), r.note ? second(r.note, 13, { ...LEFT, privacy: priv(r) }) : null), mark(r), Icon("caret-right", { font: 17, color: S.muted })));
  const list = (h, title) => rows.length ? List({ id: "rows", spacing: 0 }, Header({ height: 32 }, t(title, 17, "semibold", { ...LEFT, minScale: 0.9 })), rows.map(r => bigRow(r, h))) : empty;
  const n = Math.max(1, s.alerts.length), aH = 24 + 18 + 8 + n * 28 - 8;
  const alerts = box({ spacing: 8, maxWidth: "infinity", height: aH, cornerRadius: "concentric", margin: f === "extraLarge" ? { horizontal: -4, bottom: -4 } : { horizontal: -4 } }, t("Aandacht", 15, "semibold"),
    s.alerts.length ? s.alerts.map(a => HStack({ spacing: 8, height: 20 }, Icon("warning-circle", { font: 17, style: "fill", color: ACC, label: "Let op" }), t(a, 15, "regular", LEFT)))
      : HStack({ spacing: 8, height: 20 }, Icon("check-circle", { font: 17, style: "fill", color: ACC, label: "Niets" }), second(has ? "Niets vraagt aandacht" : "Komt na de eerste run", 15, LEFT)));
  if (f === "extraWide") return HStack({ ...base, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 0, ...FULL }, top, gap(16), alerts, gap(0)),
    VStack({ spacing: 0, ...FULL }, list(Math.floor((ctx.height - 40 - 32) / 5), "Thuis")));
  if (f === "large") return VStack(base, top, gap(12), list(Math.floor((ctx.height - 40 - 84 - 12 - 32) / 4), "Thuis"));
  return VStack(base, top, gap(12), list(Math.floor((ctx.height - 40 - 84 - 24 - 32 - aH) / 5), "Thuis"), gap(12), alerts);
};
