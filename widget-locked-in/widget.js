// Locked in: gym per week, supplements, steps and water for today.
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const S = system({ ground: P("#1E3A2A", "#11231A"), well: P("#2A4F3B", "#1B3427"), ink: P("#F1F7EE", "#EAF3E6"), gray: P("#F1F7EEBF", "#EAF3E6B8"), accent: P("#B6F03C", "#A6E22E"), muted: P("#F1F7EEA8", "#EAF3E69E") });
const { t, second, round, hero, box, root: base } = S;
const ACC = S.accent, OPEN = { color: S.accent, opacity: 0.22 }, BAR = { color: S.ink, opacity: 0.3 };
const WATER = 8;   // 8 glazen van 250 ml = 2 liter
const HABITS = [["g", "Gym vandaag", "Geweest", "Nog niet"], ["s", "Creatine + Zapply", "Genomen", "Nog niet"], ["st", "10k stappen", "Gehaald", "Nog niet"]];
const SHORT = { g: "Gym vandaag", s: "Creatine+Zapply", st: "10k stappen" }, TINY = { g: "Gym", s: "Creatine", st: "Stappen" };

const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
const entryOf = (ctx, d) => ctx.state.log[String(d)] ?? {};
const dayDone = e => !!(e.s && e.st && (e.w ?? 0) >= WATER);
const weekInfo = ctx => {
  const d = todayOf(ctx), days = weekOf(d, 1), full = settingsOf(ctx).weeklyGoal ?? 4;
  // The first week counts from the day the widget was first used, with a goal in proportion.
  const from = Math.max(days[0], Math.min(ctx.state.start ?? d, d)), avail = days.filter(x => x >= from).length;
  const goal = avail === 7 ? full : Math.max(1, Math.min(full, Math.round(full * avail / 7)));
  // extra: sessions logged by hand for a week, without a day (week 53 of 2026: 3 before the widget came).
  const done = days.filter(x => entryOf(ctx, x).g).length + (ctx.state.extra?.[String(days[0])] ?? 0), left = days.filter(x => x >= d).length;
  const open = days.filter(x => x >= d && !entryOf(ctx, x).g).length, need = Math.max(goal - done, 0);
  let say, level;
  let tiny;
  if (need === 0) { say = "Weekdoel gehaald"; tiny = "Doel gehaald"; level = "ok"; }
  else if (need > open) { say = tiny = "Niet haalbaar"; level = "alert"; }
  else if (need === open) { say = entryOf(ctx, d).g ? "Elke dag moet nu" : "Vandaag moet"; tiny = entryOf(ctx, d).g ? "Elke dag moet" : "Vandaag moet"; level = "alert"; }
  else if (need === open - 1) { say = "Geen rustdag meer"; tiny = "Geen rustdag"; level = "attention"; }
  else { say = tiny = "Nog " + need + " · " + left + (left === 1 ? " dag" : " dagen"); level = "ok"; }
  return { d, days, goal, done, need, say, tiny, level };
};
const stateIcon = level => level === "ok" ? null : Icon("warning-circle", { font: 17, style: "fill", color: ACC, label: "Let op" });
const sayLine = (w, font, o = {}) => HStack({ spacing: 4 }, t(w.tiny, font, w.level === "ok" ? "regular" : "semibold", { color: w.level === "ok" ? S.gray : S.ink, ...o }), stateIcon(w.level));

// The motif: a barbell. One plate per gym session of the goal, loaded from the middle outwards.
const plates = (w, width, height) => {
  const side = Math.ceil(w.goal / 2), center = Math.max(12, width * 0.22), pw = Math.max(5, Math.min(18, (width - center) / 2 / side - 4));
  const plate = i => RoundedRectangle({ radius: Math.min(4, pw / 2), fill: i < w.done ? ACC : OPEN, width: pw, height: height * (i < 2 ? 1 : 0.86) });
  const idx = daysFrom(0, w.goal), l = idx.filter(i => i % 2 === 0).reverse(), r = idx.filter(i => i % 2 === 1);
  return ZStack({ width, height, label: "Gym " + w.done + " van " + w.goal },
    Capsule({ fill: BAR, width, height: 6 }),
    HStack({ spacing: 0 }, HStack({ spacing: 4, width: (width - center) / 2, frameAlign: "trailing" }, l.map(plate)), Spacer({ minLength: center, maxWidth: center }), HStack({ spacing: 4, width: (width - center) / 2, frameAlign: "leading" }, r.map(plate))));
};

const ring = (on, font, name) => Icon(on ? "check-circle" : "circle", { font, style: on ? "fill" : undefined, color: on ? ACC : S.gray, label: (on ? "Gedaan, " : "Open, ") + name });
const habitRow = (ctx, [key, name, yes, no], { height, font, short, icon = 17 }) => {
  const on = !!entryOf(ctx, todayOf(ctx))[key];
  return Button({ action: "toggle", args: { key } }, HStack({ spacing: 8, height, maxWidth: "infinity" }, ring(on, icon, name),
    t(short ? SHORT[key] : name, font, "semibold", { ...LEFT, color: on ? S.muted : S.ink }), short ? null : second(on ? yes : no, font, { fixedSize: true })));
};
const waterRow = (ctx, { height, font, short, icon = 17 }) => {
  const w = entryOf(ctx, todayOf(ctx)).w ?? 0, full = w >= WATER;
  return HStack({ spacing: 4, height, maxWidth: "infinity" }, Icon("drop", { font: icon, style: full ? "fill" : undefined, color: full ? ACC : S.gray, label: full ? "Water gehaald" : "Water" }),
    t(short ? "Water " + w + "/" + WATER : "Water", font, "semibold", { ...LEFT, padding: { leading: 4 }, color: full ? S.muted : S.ink, contentTransition: "numericText" }),
    short ? null : second(w + " van " + WATER + " glazen", font, { fixedSize: true, contentTransition: "numericText" }),
    round("minus", "Glas eraf", "water", { by: -1 }, { hidden: w === 0 }), round("plus", "Glas water erbij", "water", { by: 1 }, { frameAlign: "trailing" }));
};
const rows = (ctx, o, spacing = 0) => VStack({ spacing, maxWidth: "infinity" }, HABITS.map(h => habitRow(ctx, h, o)), waterRow(ctx, o));

const weekBlock = (ctx, w) => {
  const labels = weekdayLabels(ctx.locale, 1, "short"), today = w.days.indexOf(w.d);
  const line = (name, data) => HStack({ spacing: 8 }, t(name, 13, "semibold", { width: 76, frameAlign: "leading" }), Dots({ data, columns: 7, gap: 0.5, color: ACC, empty: OPEN, today, maxWidth: "infinity", height: 24 }));
  return box({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4 } },
    t("Deze week", 15, "semibold"),
    HStack({ spacing: 8 }, Spacer({ minLength: 76, maxWidth: 76 }), HStack({ spacing: 0, maxWidth: "infinity" }, labels.map(l => t(l, 13, "regular", { color: S.muted, maxWidth: "infinity" })))),
    line(ctx.state.extra?.[String(w.days[0])] ? "Gym +" + ctx.state.extra[String(w.days[0])] : "Gym", w.days.map(x => (entryOf(ctx, x).g ? 1 : 0))),
    line("Dagdoelen", w.days.map(x => (dayDone(entryOf(ctx, x)) ? 1 : 0))));
};

widget = {
  layout: 2,
  settings: { weeklyGoal: { title: "Gymdoel per week", type: "number", min: 1, max: 7, step: 1, default: 4 } },
  initialState: { log: {}, start: 20815, extra: { "20815": 3 } },   // 20815 is Monday Dec 28 2026: 3 gym sessions that week before the widget
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    toggle(ctx, a) {
      const k = String(todayOf(ctx)), e = { ...(ctx.state.log[k] ?? {}) }, o = [...(e.o ?? [])];
      e[a.key] = !e[a.key];
      if (e[a.key]) o.push(a.key); else { const i = o.lastIndexOf(a.key); if (i >= 0) o.splice(i, 1); }
      e.o = o; ctx.state.log[k] = e; widget.prune(ctx);
    },
    water(ctx, a) {
      const k = String(todayOf(ctx)), e = { ...(ctx.state.log[k] ?? {}) }, o = [...(e.o ?? [])], w = e.w ?? 0, next = Math.max(0, Math.min(12, w + (a?.by ?? 1)));
      if (next > w) o.push("w"); else if (next < w) { const i = o.lastIndexOf("w"); if (i >= 0) o.splice(i, 1); }
      e.w = next; e.o = o; ctx.state.log[k] = e; widget.prune(ctx);
    },
    undo(ctx) {
      const k = String(todayOf(ctx)), e = { ...(ctx.state.log[k] ?? {}) }, o = [...(e.o ?? [])], last = o.pop();
      if (last === "w") e.w = Math.max(0, (e.w ?? 0) - 1); else if (last) e[last] = false;
      e.o = o; ctx.state.log[k] = e; widget.prune(ctx);
    },
  },
  prune(ctx) { const d = todayOf(ctx); if (ctx.state.start == null) ctx.state.start = d; for (const k of Object.keys(ctx.state.log)) if (+k < d - 60) delete ctx.state.log[k]; },
  render(ctx) {
    const f = ctx.family, w = weekInfo(ctx), e = entryOf(ctx, w.d), root = { ...base, align: "leading", spacing: 0 }, gap = min => Spacer({ minLength: min });
    const value = w.done + " van " + w.goal;
    if (f === "small") {
      const next = HABITS.find(h => !e[h[0]]), water = (e.w ?? 0) < WATER;
      const key = { height: 40, spacing: 6, padding: { leading: 12, trailing: 8 }, background: S.well, cornerRadius: 16, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } };
      const action = next ? Button({ action: "toggle", args: { key: next[0] } }, HStack(key, ring(false, 17, next[1]), t(TINY[next[0]], 13, "semibold", { ...LEFT, padding: { trailing: 4 } })))
        : water ? Button({ action: "water", args: { by: 1 } }, HStack(key, Icon("plus", { font: 17, color: S.ink, label: "Glas water erbij" }), t("Water " + (e.w ?? 0) + "/" + WATER, 13, "semibold", { ...LEFT, padding: { trailing: 4 } })))
        : Button({ action: "undo" }, HStack(key, Icon("arrow-bend-up-left", { font: 17, color: S.ink, label: "Ongedaan maken" }), t("Klaar", 13, "semibold", { ...LEFT, padding: { trailing: 4 } })));
      return VStack(root, t("Gym deze week", 15, "regular", { color: S.gray }), gap(2),
        HStack({ spacing: 8, height: 34 }, t(w.done + "/" + w.goal, 28, "bold", { contentTransition: "numericText", accentable: true, fixedSize: true }), plates(w, ctx.width - 40 - 8 - 64, 30)),
        gap(4), t(w.tiny, 13, w.level === "ok" ? "regular" : "semibold", { color: w.level === "ok" ? S.gray : S.ink }), gap(8), action);
    }
    if (f === "medium") return HStack({ ...root, align: "top", spacing: 12 },
      VStack({ align: "leading", spacing: 0, width: 100, maxHeight: "infinity" }, hero("Gym", w.done + "/" + w.goal, 28), gap(4),
        t(w.tiny, 15, w.level === "ok" ? "regular" : "semibold", { color: w.level === "ok" ? S.gray : S.ink, lineLimit: 2, height: 40, frameAlign: "topLeading" }), gap(4), plates(w, 100, 20)),
      box({ spacing: 0, ...FULL, padding: { horizontal: 12 }, margin: { vertical: -4, trailing: -4 } }, rows(ctx, { height: 32, font: 13, short: true })));
    const head = HStack({ align: "top", spacing: 8 }, hero("Gym deze week", value, 34), gap(0), VStack({ align: "trailing", spacing: 4, padding: { top: 2 } }, sayLine(w, 15)));
    if (f === "extraWide") return HStack({ ...root, align: "top", spacing: 32 },
      VStack({ align: "leading", spacing: 0, ...FULL }, head, gap(12), plates(w, (ctx.width - 40 - 32) / 2, 64), gap(12), weekBlock(ctx, w)),
      VStack({ align: "leading", spacing: 0, ...FULL }, t("Vandaag", 17, "semibold", { height: 32 }), Spacer({ minLength: 8, maxHeight: 8 }), rows(ctx, { height: (ctx.height - 40 - 40) / 4, font: 15 })));
    if (f === "large") return VStack(root, head, gap(12), plates(w, ctx.width - 40, 56), gap(12), rows(ctx, { height: 42, font: 15 }, 2));
    return VStack(root, head, gap(16), plates(w, ctx.width - 40, 72), gap(16), rows(ctx, { height: 48, font: 15 }, 2), gap(16), weekBlock(ctx, w));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const w = weekInfo(ctx); return Gauge({ value: Math.min(w.done, w.goal), min: 0, max: w.goal, label: "Gym", valueLabel: String(w.done), style: "circularCapacity" }); },
    rectangular: ctx => { const w = weekInfo(ctx), e = entryOf(ctx, w.d), n = HABITS.filter(h => e[h[0]]).length + ((e.w ?? 0) >= WATER ? 1 : 0);
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text("Gym " + w.done + " van " + w.goal, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        Text(w.say, { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text("Vandaag " + n + " van 4", { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary" })); },
    inline: ctx => { const w = weekInfo(ctx); return Text("Gym " + w.done + "/" + w.goal + (w.level === "ok" ? "" : " · " + (w.level === "alert" && w.say === "Vandaag moet" ? "vandaag!" : "let op"))); },
  },
  control: ctx => { const w = entryOf(ctx, todayOf(ctx)).w ?? 0; return { title: "Glas water", value: w + " van " + WATER, icon: "drop", action: "water", args: { by: 1 } }; },
};
