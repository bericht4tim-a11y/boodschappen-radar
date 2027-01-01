// Thuis: Tims homepagina in een widget. Een geplande taak schrijft data.json 3x per dag.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const P = (light, dark) => ({ light, dark });
// Green glass, like the Thuis page: deep forest ground, frosted panels with a light rim, lime accent.
const S = system({ ground: P("#16301F", "#0F2016"), well: P("#22452F", "#18301F"), ink: P("#EEF6E8", "#E8F1E2"), gray: P("#EEF6E8BF", "#E8F1E2B8"), accent: P("#C6F432", "#B4E22A"), muted: P("#EEF6E8A8", "#E8F1E29E") });
const { t, second, hero, root } = S;
const ACC = S.accent, DIM = { color: S.ink, opacity: 0.35 }, RIM = { color: "#CDFFDE", opacity: 0.35 };
const OLD = 25 * 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const THUIS = "https://claude.ai/artifact/2MeNSdtnTkPHUFtbutL7sU";
const MOD = { boodschappen: ["shopping-cart", "#F2795F"], vanavond: ["fork-knife", "#F2C14E"], afval: ["trash", "#7BD66A"], voorraad: ["package", "#7FB2FF"],
  mail: ["envelope", "#F59CC8"], codes: ["tag", "#5FD3D0"], financien: ["coins", "#C6F432"], agenda: ["calendar", "#8FE3C0"], gym: ["barbell", "#C6F432"] };
const LABEL = { boodschappen: "Open boodschappen", vanavond: "Open recepten", afval: "Open afvalkalender", voorraad: "Open voorraad", mail: "Open mail", codes: "Open kortingscodes", financien: "Open financiën", agenda: "Open agenda", gym: "Open Locked in" };
const text = v => (typeof v === "string" ? v.trim() : "");
const num = v => (Number.isFinite(v) ? v : 0);
const safe = u => (typeof u === "string" && /^https:\/\//.test(u) ? u : "");
const panel = (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: { linear: [{ color: "#FFFFFF", opacity: 0.13 }, { color: "#FFFFFF", opacity: 0.04 }], from: "topLeading", to: "bottomTrailing" }, border: { color: RIM, width: 1 }, cornerRadius: 16, ...o }, kids);
const tile = (key, size) => { const [name, color] = MOD[key] || ["house", "#C6F432"];
  return Icon(name, { font: size > 32 ? 20 : 17, style: "fill", color: "#13261A", width: size, height: size, background: color, cornerRadius: size > 32 ? 12 : 10 }); };

// The glass: water fills it by the share of glasses. Paths run in a 0...1 frame.
const gx = y => [0.12 + 0.08 * y, 0.88 - 0.08 * y];
const glass = (f, w, h) => { const top = 0.93 - 0.85 * Math.max(0, Math.min(1, f)), [a, b] = gx(top), [c, d] = gx(0.93);
  return ZStack({ width: w, height: h, label: "Water" },
    f > 0 ? Path({ d: [["M", a, top], ["L", b, top], ["L", d, 0.93], ["L", c, 0.93], ["Z"]], fill: { linear: ["#A6E8FF", "#2F8FD0"], from: "top", to: "bottom" }, width: w, height: h }) : null,
    Path({ d: [["M", 0.12, 0.04], ["L", 0.88, 0.04], ["L", 0.8, 0.96], ["L", 0.2, 0.96], ["Z"]], stroke: { color: "#E6FFF0", opacity: 0.85 }, lineWidth: 2, width: w, height: h })); };
const check = (on, name, label) => Icon(name, { font: 17, style: on ? "fill" : undefined, color: on ? ACC : DIM, label });
const marks = (s, sp = 10) => HStack({ spacing: sp }, check(s.gym, "barbell", s.gym ? "Gym gedaan" : "Gym open"), check(s.supps, "pill", s.supps ? "Creatine en Zapply genomen" : "Creatine en Zapply open"), check(s.steps, "person-simple-walk", s.steps ? "10k stappen gehaald" : "10k stappen open"));

widget = {
  layout: 2,
  initialState: { at: 0, gymDone: 0, gymGoal: 4, gymSay: "", gymWarn: false, gym: false, supps: false, steps: false, water: 0, waterGoal: 8, events: [], rows: [], alerts: [] },
  refreshMinutes: 60,
  async load(ctx) {
    const d = storage.get("data", null), at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN, s = ctx.state;
    s.at = isNaN(at) ? 0 : at;
    s.gymDone = num(d?.gymDone); s.gymGoal = num(d?.gymGoal) || 4; s.gymSay = text(d?.gymSay); s.gymWarn = d?.gymWarn === true;
    s.gym = d?.gym === true; s.supps = d?.supps === true; s.steps = d?.steps === true; s.water = num(d?.water); s.waterGoal = num(d?.waterGoal) || 8;
    s.events = (d && Array.isArray(d.events) ? d.events : []).filter(e => e && text(e.title)).slice(0, 3).map(e => ({ key: "agenda", title: text(e.title), value: text(e.title), note: text(e.when), link: THUIS + "#agenda", alert: false }));
    s.rows = (d && Array.isArray(d.rows) ? d.rows : []).filter(r => r && text(r.title) && text(r.value)).slice(0, 5)
      .map(r => ({ key: text(r.key), title: text(r.title), value: text(r.value), note: text(r.note), link: safe(r.link), alert: r.alert === true }));
    s.alerts = (d && Array.isArray(d.alerts) ? d.alerts : []).map(text).filter(Boolean).slice(0, 4);
  },
  timeline(ctx) { return [{ at: ctx.state.at + OLD, state: {} }]; },
  render(ctx) { return view(ctx); },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const s = ctx.state, n = done(s); return Gauge({ value: n, min: 0, max: 4, label: "Vandaag", valueLabel: String(n), style: "circularCapacity" }); },
    rectangular: ctx => { const s = ctx.state, e = s.events[0];
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(s.at ? "Check-in " + done(s) + " van 4" : "Thuis", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        Text(s.at ? "Water " + s.water + " van " + s.waterGoal : "Wacht op de eerste run", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(e ? e.title : s.gymSay, { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary" })); },
    inline: ctx => Text(ctx.state.at ? "Vandaag " + done(ctx.state) + "/4 · gym " + ctx.state.gymDone + "/" + ctx.state.gymGoal : "Thuis"),
  },
};
const done = s => [s.gym, s.supps, s.steps].filter(Boolean).length + (s.water >= s.waterGoal ? 1 : 0);

const view = ctx => {
  const s = ctx.state, f = ctx.family, base = { ...root, align: "leading", spacing: 0 }, gap = m => Spacer({ minLength: m });
  const has = s.at > 0, old = has && ctx.now - s.at >= OLD, n = done(s), wf = s.water / (s.waterGoal || 8);
  const stamp = has ? new Intl.DateTimeFormat(ctx.locale, { hour: "2-digit", minute: "2-digit", timeZone: ctx.timeZone }).format(new Date(s.at)) : "";
  const gymRow = { key: "gym", title: "Gym deze week", value: s.gymDone + " van " + s.gymGoal, note: s.gymSay, link: THUIS + "#lockedin", alert: s.gymWarn };
  const items = [...s.events, ...s.rows.filter(r => r.alert), gymRow, ...s.rows.filter(r => !r.alert)];
  const priv = r => r.key === "financien" || r.key === "mail";
  const mark = r => r.alert ? Icon("warning-circle", { font: 17, style: "fill", color: ACC, label: "Vraagt aandacht" }) : null;
  const link = (r, kid) => Link(r.link || THUIS, { label: LABEL[r.key] || "Open Thuis" }, kid);
  const age = z => HStack({ spacing: 4, maxWidth: "infinity" }, second("Oud", z, { fixedSize: true }), Text({ date: s.at, style: "relative", font: z, color: S.gray, lineLimit: 1, minScale: 0.7, ...LEFT }));
  const empty = VStack({ spacing: 6, ...FULL, frameAlign: "center" }, Icon("house", { font: 28, style: "fill", color: ACC }), second(has ? "Alles rustig" : "Nog leeg", 15));
  const checkLabel = "Check-in";

  if (f === "small") {
    const h = ctx.height - 68;
    const first = { key: "check" };
    const one = r => r.key === "check"
      ? HStack({ spacing: 8, height: h, ...LEFT, frameAlign: "topLeading" }, glass(wf, 34, 48), VStack({ align: "leading", spacing: 4, ...LEFT },
          t(n + " van 4", 17, "bold", { accentable: true, contentTransition: "numericText" }), second("Water " + s.water + "/" + s.waterGoal, 15, LEFT), gap(0), marks(s, 6)))
      : r.key === "agenda" ? VStack({ align: "leading", spacing: 4, height: h, ...LEFT, frameAlign: "topLeading" }, t("Agenda", 13, "regular", { color: S.gray, ...LEFT }), t(r.note, 15, "semibold", LEFT), second(r.value, 13, { lineLimit: 2, ...LEFT }), gap(0))
      : VStack({ align: "leading", spacing: 4, height: h, ...LEFT, frameAlign: "topLeading" }, t(r.title, 13, "regular", { color: S.gray, ...LEFT }),
          t(r.value, 15, "semibold", { ...LEFT, privacy: priv(r) }), gap(0), r.note ? second(r.note, 13, { lineLimit: 2, ...LEFT, privacy: priv(r) }) : null);
    return VStack({ ...base, padding: { horizontal: 4, bottom: 4 } }, has ? List({ id: "rows", spacing: 0 }, Header({ height: 32 }, t(old ? "Oud" : "Vandaag", 15, "semibold", { ...LEFT, minScale: 0.9 })), [first, ...items].map(one)) : empty);
  }
  if (f === "medium") {
    const h = (ctx.height - 72) / 2;
    const one = r => link(r, HStack({ spacing: 12, height: h, ...LEFT }, tile(r.key, 28), VStack({ align: "leading", spacing: 4, ...LEFT }, t(r.value, 13, "semibold", { ...LEFT, privacy: priv(r) }), second(r.key === "agenda" ? r.note : r.title, 13, LEFT)), mark(r)));
    return HStack({ ...base, align: "top", spacing: 12 },
      Link(THUIS, { label: "Open Thuis" }, VStack({ align: "leading", spacing: 0, width: 100, maxHeight: "infinity" }, second(checkLabel, 13), gap(4),
        HStack({ spacing: 8 }, glass(wf, 40, 56), VStack({ align: "leading", spacing: 2 }, t(has ? n + "/4" : "–", 28, "bold", { accentable: true, contentTransition: "numericText" }), second(s.water + "/" + s.waterGoal, 15))),
        gap(6), marks(s))),
      VStack({ spacing: 0, ...FULL }, items.length ? List({ id: "rows", spacing: 0 }, Header({ height: 32 }, t(old ? "Oud" : "Vandaag", 15, "semibold", { ...LEFT, minScale: 0.9 })), items.map(one)) : empty));
  }
  const top = Link(THUIS, { label: "Open Thuis" }, panel({ maxWidth: "infinity", height: 80, padding: { horizontal: 12, vertical: 8 }, cornerRadius: "concentric" },
    HStack({ spacing: 14 }, glass(wf, 44, 62), VStack({ align: "leading", spacing: 2, ...LEFT }, old ? age(15) : second("Check-in", 15), t(has ? n + " van 4" : "–", 28, "bold", { accentable: true, contentTransition: "numericText" })),
      VStack({ align: "trailing", spacing: 8 }, marks(s), second("Water " + s.water + "/" + s.waterGoal, 13)))));
  const bigRow = (r, h) => link(r, HStack({ spacing: 12, height: h, ...LEFT }, tile(r.key, 36), VStack({ align: "leading", spacing: 4, ...LEFT },
    t(r.key === "agenda" ? r.title : r.title + " · " + r.value, 13, "semibold", { ...LEFT, privacy: priv(r) }), r.note ? second(r.note, 13, { ...LEFT, privacy: priv(r) }) : null), mark(r), Icon("caret-right", { font: 17, color: S.muted })));
  const list = (h, title) => items.length ? List({ id: "rows", spacing: 0 }, Header({ height: 32 }, t(title, 17, "semibold", { ...LEFT, minScale: 0.9 })), items.map(r => bigRow(r, h))) : empty;
  const nA = Math.max(1, s.alerts.length), aH = 24 + 18 + 8 + nA * 28 - 8;
  const alerts = panel({ spacing: 8, maxWidth: "infinity", height: aH, cornerRadius: "concentric", margin: f === "extraLarge" ? { horizontal: -4, bottom: -4 } : { horizontal: -4 } }, t("Aandacht", 15, "semibold"),
    s.alerts.length ? s.alerts.map(a => HStack({ spacing: 8, height: 20 }, Icon("warning-circle", { font: 17, style: "fill", color: ACC, label: "Let op" }), t(a, 15, "regular", LEFT)))
      : HStack({ spacing: 8, height: 20 }, Icon("check-circle", { font: 17, style: "fill", color: ACC, label: "Niets" }), second(has ? "Niets vraagt aandacht" : "Komt na de eerste run", 15, LEFT)));
  if (f === "extraWide") return HStack({ ...base, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 0, ...FULL }, top, gap(16), alerts, gap(0)),
    VStack({ spacing: 0, ...FULL }, list(Math.floor((ctx.height - 40 - 32) / 5), "Vandaag")));
  if (f === "large") return VStack(base, top, gap(12), list(Math.floor((ctx.height - 40 - 80 - 12 - 32) / 4), "Vandaag"));
  return VStack(base, top, gap(12), list(Math.floor((ctx.height - 40 - 80 - 24 - 32 - aH) / 5), "Vandaag"), gap(12), alerts);
};
