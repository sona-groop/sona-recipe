// SPDX-License-Identifier: AGPL-3.0-or-later
// Always Delicious With Sona for Linux: GTK 3, run with GJS. Copyright (C) 2026 Carol and Josh (jhdrummer3).
// Old, classic, new, family and your own recipes, with step-by-step cooking,
// for blind and sighted cooks. The recipes, rules and sounds are shared with the
// phone, Windows and web app (in ../www).
imports.gi.versions.Gtk = "3.0";
imports.gi.versions.Gdk = "3.0";
imports.gi.versions.Atk = "1.0";
const { Gtk, Gdk, GLib, Gio, Atk } = imports.gi;
const System = imports.system;
let Gst = null;
try { imports.gi.versions.Gst = "1.0"; Gst = imports.gi.Gst; Gst.init(null); } catch (e) { Gst = null; }

const APP_ID = "org.sona.Recipe";
const NAME = "Always Delicious With Sona";
const HERE = GLib.path_get_dirname(System.programPath || System.programInvocationName);
const WWW = GLib.getenv("SONA_RECIPE_WWW") || GLib.build_filenamev([HERE, "..", "www"]);
const SILENT = !!GLib.getenv("SONA_RECIPE_SILENT");   // tests: no speech, no sound
function readText(path) { const [, bytes] = GLib.file_get_contents(path); return new TextDecoder().decode(bytes); }
const NS = (0, eval)(["recipe_data.js", "extra_data.js", "recipes.js", "sounds.js"].map(f => readText(GLib.build_filenamev([WWW, f]))).join("\n;\n") +
  "\n;({ SPIRITS, spiritsIn, kindName, VERSION, SOURCES, RECIPES, CATS, CAT_IDS, USER_CATS, LEVELS, LEVEL_IDS, TYPES, TYPE_IDS, OLD_WORDS, HELP_TEXT, findRecipe, recipesIn, countIn, typesIn, typeOf, guessType, search, sourceOf, timeText, facts, ingredientsText, stepsText, recipeSpeech, recipeCopy, stepSpeech, stepMinutes, nutritionLines, estimate, safetyLines, kindOf, CAT_KINDS, catKey, isLight, isDiabetic, carbsOf, caloriesOf, fatOf, forOne, forOneSpeech, servingsOf, newSave, fixSave, checkRecipe, saveFamily, deleteFamily, toggleFav, isFav, favoritesByType, markCooked, markViewed, progressLines, SK })");

// ---- Settings and people ------------------------------------------------------------------------
const CONFIG_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), "sona-recipe"]);
const PROFILES = GLib.build_filenamev([CONFIG_DIR, "profiles.json"]);
const DEFAULTS = { speech: true, speakMenus: null, autoRead: true, rate: 165, sounds: true, effectsVolume: 80, music: false, musicVolume: 25, large: false, contrast: false };
function loadStore() { try { const st = JSON.parse(readText(PROFILES)); st.users = st.users || {}; return st; } catch (e) { return { last: null, users: {} }; } }
function saveStore(st) { try { GLib.mkdir_with_parents(CONFIG_DIR, 0o700); GLib.file_set_contents(PROFILES, JSON.stringify(st, null, 1)); GLib.chmod(PROFILES, 0o600); } catch (e) { /* not saved */ } }
function hashPin(pin, salt) { return GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, salt + ":" + pin, -1); }
function screenReaderRunning() { try { const [, out] = GLib.spawn_command_line_sync("pgrep -f -i -c /linda-|orca"); return parseInt(new TextDecoder().decode(out), 10) > 0; } catch (e) { return false; } }
function fillSettings(s) {
  s = s || {};
  for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k];
  for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k];
  // Reading each button as you move is on, unless a screen reader already does that.
  if (s.speakMenus === null) s.speakMenus = !screenReaderRunning();
  return s;
}

// ---- Speech and sound ------------------------------------------------------------------------------
class Speaker {
  constructor() { this.pipe = null; this.proc = null; if (SILENT) return; try { this.proc = Gio.Subprocess.new(["python3", GLib.build_filenamev([HERE, "speak_helper.py"])], Gio.SubprocessFlags.STDIN_PIPE); this.pipe = this.proc.get_stdin_pipe(); } catch (e) { this.proc = null; } }
  send(line) { if (!this.pipe) return; try { this.pipe.write_all(new TextEncoder().encode(line + "\n"), null); } catch (e) { this.pipe = null; } }
  say(text, urgent, rate) { this.send("SAY " + Math.round(rate || 165) + " " + (urgent ? 1 : 0) + " 0 " + String(text).replace(/\s+/g, " ")); }
  stop() { this.send("STOP"); }
  close() { this.stop(); if (this.proc) this.proc.force_exit(); }
}
class Audio {
  constructor(settings) {
    this.settings = settings; this.playing = new Set(); this.musicBin = null; this.song = null; this.wait = 0;
    this.dir = GLib.build_filenamev([GLib.get_user_cache_dir(), "sona-recipe", "sounds-" + NS.VERSION]);
    this.ok = Gst !== null && Gst.ElementFactory.find("playbin") !== null && !SILENT;
    this.maker = null;
    if (this.ok) { try { this.maker = Gio.Subprocess.new(["gjs", GLib.build_filenamev([HERE, "makesounds.js"]), this.dir, WWW], Gio.SubprocessFlags.NONE); } catch (e) { this.maker = null; } }
  }
  path(name) { return GLib.build_filenamev([this.dir, name + ".wav"]); }
  has(name) { return GLib.file_test(this.path(name), GLib.FileTest.EXISTS); }
  bin(name, vol) {
    const pb = Gst.ElementFactory.make("playbin", null); if (!pb) return null;
    pb.set_property("uri", GLib.filename_to_uri(this.path(name), null)); pb.set_property("volume", Math.max(0, Math.min(1.5, vol)));
    return pb;
  }
  play(name, vol) {
    if (!this.ok || !this.settings.sounds || this.playing.size > 12 || !this.has(name)) return;
    const pb = this.bin(name, (vol === undefined ? 1 : vol) * this.settings.effectsVolume / 100); if (!pb) return;
    const bus = pb.get_bus(); bus.add_signal_watch();
    bus.connect("message", (_b, msg) => { if (msg.type === Gst.MessageType.EOS || msg.type === Gst.MessageType.ERROR) { pb.set_state(Gst.State.NULL); bus.remove_signal_watch(); this.playing.delete(pb); } });
    this.playing.add(pb); pb.set_state(Gst.State.PLAYING);
  }
  music(name) {
    if (!this.ok) return;
    if (this.song === name && this.musicBin) return;
    this.stopMusic(); this.song = name;
    if (!name || !this.settings.music) return;
    if (!this.has("music_" + name)) { if (!this.wait) this.wait = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 700, () => { this.wait = 0; const s = this.song; this.song = null; if (s) this.music(s); return false; }); return; }
    const pb = this.bin("music_" + name, this.settings.musicVolume / 100); if (!pb) return;
    const bus = pb.get_bus(); bus.add_signal_watch();
    bus.connect("message", (_b, msg) => { if (msg.type === Gst.MessageType.EOS) pb.seek_simple(Gst.Format.TIME, Gst.SeekFlags.FLUSH, 0); });
    this.musicBin = pb; this.musicBus = bus; pb.set_state(Gst.State.PLAYING);
  }
  musicVolume() { if (this.musicBin) this.musicBin.set_property("volume", this.settings.musicVolume / 100); }
  stopMusic() { if (this.musicBin) { this.musicBin.set_state(Gst.State.NULL); this.musicBus.remove_signal_watch(); this.musicBin = null; } }
  refreshMusic() { const s = this.song; this.stopMusic(); this.song = null; if (s) this.music(s); }
  stopAll() { for (const pb of this.playing) pb.set_state(Gst.State.NULL); this.playing.clear(); this.stopMusic(); if (this.maker) this.maker.force_exit(); }
}


// ---- The window --------------------------------------------------------------------------------------
class Win {
  constructor(app) {
    this.store = loadStore(); this.user = null; this.signedIn = false;
    this.settings = fillSettings({}); this.guestSave = NS.newSave();
    this.speaker = new Speaker(); this.audio = new Audio(this.settings);
    this.timerEnd = 0; this.timerId = 0; this.timerWarned = false;
    this.win = new Gtk.ApplicationWindow({ application: app, title: NAME, default_width: 950, default_height: 760 });
    this.css = new Gtk.CssProvider();
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), this.css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    const outer = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL });
    this.stack = new Gtk.Stack({ vexpand: true });
    this.status = new Gtk.Label({ label: "", wrap: true, xalign: 0, margin: 8, selectable: true });
    this.status.get_style_context().add_class("status");
    outer.pack_start(this.stack, true, true, 0); outer.pack_start(this.status, false, false, 0);
    this.win.add(outer);
    this.win.connect("key-press-event", (_w, ev) => this.onKey(ev));
    this.win.connect("set-focus", (_w, widget) => this.onFocus(widget));
    this.win.connect("delete-event", () => { this.quit(); return false; });
    this.applyStyle();
    this.signInPage(true);
    this.win.show_all();
    this.audio.play("hello");
  }
  say(text, urgent) { if (!text) return; this.status.set_text(text); if (this.settings.speech) this.speaker.say(text, urgent, this.settings.rate); }
  name(widget, name, desc) {
    const acc = widget.get_accessible();
    if (acc) { if (name) Atk.Object.prototype.set_name.call(acc, name); if (desc) Atk.Object.prototype.set_description.call(acc, desc); }
    if (desc) widget.set_tooltip_text(desc);
    return widget;
  }
  button(label, fn, desc, spoken) {
    const b = Gtk.Button.new_with_mnemonic(label);
    b.connect("clicked", () => { this.audio.play("click", 0.5); fn(); });
    this.name(b, spoken || label.replace(/_/g, ""), desc);
    return b;
  }
  label(text, cls, focusable) {
    const l = new Gtk.Label({ label: text, wrap: true, xalign: 0, selectable: !!focusable, can_focus: !!focusable });
    if (cls) for (const c of cls.split(" ")) l.get_style_context().add_class(c);
    if (focusable) this.name(l, text);
    return l;
  }
  page(id, title, widgets, focus) {
    const old = this.stack.get_child_by_name(id); if (old) this.stack.remove(old);
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 8, margin: 18 });
    box.pack_start(this.label(title, "title"), false, false, 0);
    for (const w of widgets) if (w) box.pack_start(w, false, false, 0);
    const scroll = new Gtk.ScrolledWindow({ hscrollbar_policy: Gtk.PolicyType.NEVER }); scroll.add(box);
    this.stack.add_named(scroll, id); scroll.show_all(); this.stack.set_visible_child_name(id);
    this.pageId = id; this.win.set_title(title + " - " + NAME);
    if (focus) { this.quiet = true; focus.grab_focus(); this.quiet = false; }
  }
  onFocus(widget) {
    if (!widget || this.quiet || !this.settings.speech || !this.settings.speakMenus) return;
    const acc = widget.get_accessible(); let text = acc ? Atk.Object.prototype.get_name.call(acc) || "" : "";
    if (widget instanceof Gtk.CheckButton) text += widget.get_active() ? ", on" : ", off";
    if (widget instanceof Gtk.Scale) text += ", " + Math.round(widget.get_value());
    const desc = acc ? Atk.Object.prototype.get_description.call(acc) : ""; if (desc) text += ". " + desc;
    if (text) { this.audio.play("click", 0.3); this.speaker.say(text, true, this.settings.rate); }
  }
  applyStyle() {
    const size = this.settings.large ? 24 : 17;
    const colors = this.settings.contrast
      ? "window, scrolledwindow, viewport, box, label, textview, text { background: #000; color: #fff; } button { background: #000; color: #ff0; border: 3px solid #ff0; } button:focus { background: #ff0; color: #000; } button label { background: transparent; color: inherit; } .card { border: 3px solid #fff; }"
      : "window, viewport { background: #fff7ee; color: #2d1f12; } button { background: #ffffff; border: 2px solid #b5531c; border-radius: 14px; } button:focus { background: #ffe0c7; outline: 4px solid #1c71d8; } .status { background: #fbe3cf; } .card { background: #ffffff; border: 2px solid #b5531c; border-radius: 18px; } textview { border: 2px solid #b5531c; }";
    this.css.load_from_data(`* { font-size: ${size}px; } .title { font-size: ${size + 10}px; font-weight: bold; } button { padding: 10px; } .big { font-size: ${size + 4}px; font-weight: bold; } .head { font-size: ${size + 6}px; font-weight: bold; } .card { padding: 16px; } ${colors}`);
  }
  persist() { if (this.user) saveStore(this.store); }
  profile() { return this.user ? this.store.users[this.user] : null; }
  save() { const p = this.profile(); if (!p) { this.guestSave = NS.fixSave(this.guestSave); return this.guestSave; } p.save = NS.fixSave(p.save); return p.save; }
  entry(labelText, secret, value) {
    const box = new Gtk.Box({ spacing: 8 }), e = new Gtk.Entry({ visibility: !secret }), l = Gtk.Label.new_with_mnemonic(labelText);
    if (value) e.set_text(value);
    l.set_mnemonic_widget(e); this.name(e, labelText.replace(/_/g, "").replace(/:$/, ""));
    box.pack_start(l, false, false, 0); box.pack_start(e, true, true, 0); return [box, e];
  }
  textArea(labelText, value, hint) {
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 4 }), l = Gtk.Label.new_with_mnemonic(labelText); l.set_xalign(0);
    const tv = new Gtk.TextView({ wrap_mode: Gtk.WrapMode.WORD_CHAR, accepts_tab: false, height_request: 110 });
    tv.get_buffer().set_text(value || "", -1);
    l.set_mnemonic_widget(tv); this.name(tv, labelText.replace(/_/g, "").replace(/:$/, ""), hint);
    box.pack_start(l, false, false, 0); box.pack_start(tv, false, false, 0); return [box, tv];
  }
  combo(labelText, items, active) {
    const box = new Gtk.Box({ spacing: 8 }), c = new Gtk.ComboBoxText(), l = Gtk.Label.new_with_mnemonic(labelText);
    items.forEach(i => c.append(i[0], i[1])); c.set_active_id(active || items[0][0]);
    l.set_mnemonic_widget(c); this.name(c, labelText.replace(/_/g, "").replace(/:$/, ""));
    box.pack_start(l, false, false, 0); box.pack_start(c, false, false, 0); return [box, c];
  }
  text(tv) { const b = tv.get_buffer(); return b.get_text(b.get_start_iter(), b.get_end_iter(), false); }
  // ---- sign in
  signInPage(first) {
    this.signedIn = false;
    const names = Object.keys(this.store.users).sort((a, b) => (b === this.store.last) - (a === this.store.last) || a.localeCompare(b));
    const people = names.map(n => this.button(n.replace(/_/g, "__"), () => this.signIn(n), (this.store.users[n].salt ? "Has a password. " : "") + NS.fixSave(this.store.users[n].save).family.length + " of your own recipes", "Sign in as " + n));
    const fresh = this.button("_New person", () => this.newProfilePage(), "Make a profile to save your recipes, favorites and progress");
    this.page("signin", "Who is cooking today?", [this.label(names.length ? "Choose your name. Your recipes, favorites, progress and settings are saved for you." : "Make a profile to save your own recipes, favorites and progress, or continue as a guest."),
      ...people, fresh, this.button("Continue as a _guest", () => this.useProfile(null), "Nothing is saved"), this.button("_Help", () => this.helpPage(() => this.signInPage())), this.button("_Quit", () => this.quit())], people[0] || fresh);
    this.say((first ? "Welcome to " + NAME + "! " : "") + "Who is cooking today? Choose your name, make a new profile, or continue as a guest. Use Tab or the arrow keys to move, and Enter to choose. Press F1 for help.");
  }
  signIn(name) {
    const u = this.store.users[name]; if (!u.salt) { this.useProfile(name); return; }
    const [box, e] = this.entry("_Password:", true);
    const ok = this.button("_Sign in", () => { if (hashPin(e.get_text(), u.salt) === u.hash) this.useProfile(name); else { this.audio.play("wrong"); this.say("That password is not right. Try again.", true); e.set_text(""); e.grab_focus(); } });
    e.connect("activate", () => ok.clicked());
    this.page("password", "Password for " + name, [box, ok, this.button("_Back", () => this.signInPage())], e);
    this.say("Type the password for " + name + ", then press Enter.", true);
  }
  newProfilePage(keepGuest) {
    const [nb, name] = this.entry("_Name:"), [pb, pin] = this.entry("_Password (you can leave it empty):", true), [pb2, pin2] = this.entry("_Type the password again:", true);
    const make = this.button("_Make my profile", () => {
      const n = name.get_text().trim(); let err = "";
      if (!n) err = "Type your name first."; else if (n.length > 30) err = "Use a shorter name, 30 letters or fewer.";
      else if (Object.keys(this.store.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + ".";
      else if (pin.get_text() !== pin2.get_text()) err = "The two passwords are not the same.";
      if (err) { this.audio.play("wrong"); this.say(err, true); return; }
      const salt = pin.get_text() ? GLib.uuid_string_random() : "";
      const keep = keepGuest && !this.user;
      this.store.users[n] = { salt: salt, hash: salt ? hashPin(pin.get_text(), salt) : "", settings: keep ? this.settings : fillSettings({}), save: keep ? this.guestSave : NS.newSave() };
      this.useProfile(n, true);
    });
    this.page("newprofile", "New profile", [nb, pb, pb2, make, this.button("_Back", () => this.signInPage())], name);
    this.say("Let's make your profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
  }
  useProfile(name, fresh) {
    this.user = name; this.signedIn = true;
    if (name) { const u = this.store.users[name]; u.settings = fillSettings(u.settings); u.save = NS.fixSave(u.save); this.settings = u.settings; this.store.last = name; saveStore(this.store); }
    else if (!fresh) { this.settings = fillSettings({}); this.guestSave = NS.newSave(); }
    this.audio.settings = this.settings; this.applyStyle();
    this.homePage(name ? (fresh ? "Welcome, " + name + "!" : "Welcome back, " + name + "!") : "Hello, guest! Your recipes and favorites won't be saved.");
  }
  // ---- home
  homePage(greet) {
    const s = this.save();
    const secs = NS.CAT_IDS.map(c => this.button("_" + NS.catKey(c) + ". " + NS.CATS[c].name + " (" + NS.countIn(s, c) + ")", () => this.sectionPage(c), NS.CATS[c].about, NS.catKey(c) + ". " + NS.CATS[c].name + ", " + NS.countIn(s, c) + " recipes"));
    const timer = this.timerEnd ? this.label(this.timerText(), "big", true) : null;
    const favs = this.button("My _favorite recipes (" + s.favorites.length + ")", () => this.favPage(), "Key V, from any page. The recipes you add to favorites", "My favorite recipes, " + s.favorites.length);
    this.page("home", (this.user ? this.user + "'s " : "") + "Always Delicious With Sona", [timer, favs, ...secs,
      this.button("_Add a recipe", () => this.editPage(null), "Key A. Add a family recipe or one of your own"), this.button("_Search recipes", () => this.searchPage(), "Key S"),
      this.button("Kitchen _timer", () => this.timerPage(0), "Key T"),
      this.button("Old cooking _words", () => this.wordsPage(), "Key W"), this.button("My _progress", () => this.statsPage(), "Key P"),
      this.button("Sign in and save progre_ss", () => this.accountPage()), this.button("Se_ttings", () => this.settingsPage()), this.button("_Help", () => this.helpPage(() => this.homePage())),
      this.button(this.user ? "Sign _out" : "Sign _in", () => this.signInPage()), this.button("_Quit", () => this.quit())], secs[0]);
    this.say((greet ? greet + " " : "") + "Choose old, classic, new, family or my recipes, home remedies, drinks, meals for one, lighter recipes, diabetes-friendly recipes, desserts, or breads and pastries, with keys 1 to 9, 0, D and B. Press V for your favorite recipes, A to add a recipe, or S to search.", true);
  }
  // ---- a section: the kinds of meals
  sectionPage(cat) {
    this.cat = cat; const s = this.save(), list = NS.typesIn(s, cat), total = NS.countIn(s, cat);
    const items = [this.label(NS.CATS[cat].about)];
    const all = this.button("All kinds of meals (" + total + ")", () => this.listPage(cat, null, null));
    items.push(all);
    const btns = list.map(t => cat === "drinks" && t.id === "mixed" ? this.button(t.name.replace(/_/g, "__") + " (" + t.count + ")", () => this.spiritPage(), "Choose by liquor, like Jack Daniel's, Evan Williams or Bacardi", t.name + ", " + t.count + " recipes, by liquor")
      : this.button(t.name.replace(/_/g, "__") + " (" + t.count + ")", () => this.listPage(cat, t.id, null), "", t.name + ", " + t.count + " recipes"));
    items.push(...btns);
    if (NS.USER_CATS.indexOf(cat) >= 0) items.push(this.button("_Add a recipe here", () => this.editPage(null, cat), "Key A"));
    items.push(this.button("_Back", () => this.homePage()));
    this.page("section", NS.CATS[cat].name, items, total ? (btns[0] || all) : items[items.length - 2]);
    this.say(NS.CATS[cat].name + ". " + (total ? total + " recipes in " + list.length + " kinds of meals. Choose a kind of meal, like " + list.slice(0, 4).map(t => t.name.toLowerCase()).join(", ") + "." : "No recipes here yet. Choose Add a recipe here."), true);
  }
  // ---- mixed drinks: choose the liquor you have, then see the drinks you can make with it
  spiritPage() {
    this.cat = "drinks"; const s = this.save(), sp = NS.spiritsIn(s), total = NS.countIn(s, "drinks", null, "mixed");
    const all = this.button("All mixed drinks (" + total + ")", () => this.listPage("drinks", "mixed", null), "", "All mixed drinks, " + total + " recipes");
    const btns = sp.map(x => this.button(x.name.replace(/_/g, "__") + " (" + x.count + ")", () => this.listPage("drinks", "mixed", null, x.id), NS.SPIRITS[x.id].about, x.name + ", " + x.count + " recipes"));
    this.page("spirits", NS.kindName("drinks", "mixed"), [this.label("For adults 21 and over. Choose the liquor you have, like Jack Daniel's, Evan Williams or Bacardi, to see the drinks you can make with it. A drink with more than one liquor is in each of their lists."), all, ...btns, this.button("_Back", () => this.sectionPage("drinks"))], btns[0] || all);
    this.say("Mixed drinks with alcohol, for adults 21 and over. " + total + " drinks in " + sp.length + " lists by liquor. The first is " + (sp[0] ? sp[0].name : "All mixed drinks") + ".", true);
  }
  listBack() { const [cat, type] = this.listArgs; if (cat === "drinks" && type === "mixed") this.spiritPage(); else this.sectionPage(cat); }
  // ---- a list of recipes, filtered by kind, liquor and difficulty
  listPage(cat, type, level, spirit) {
    this.listArgs = [cat, type, level, spirit];
    const s = this.save(), list = NS.recipesIn(s, cat, level, type, spirit);
    const where = spirit ? NS.SPIRITS[spirit].name + ", mixed drinks" : NS.kindName(cat, type) + ", " + NS.CATS[cat].name.toLowerCase();
    const filters = new Gtk.FlowBox({ selection_mode: Gtk.SelectionMode.NONE, max_children_per_line: 4, min_children_per_line: 2, homogeneous: true });
    const lv = [[null, "All"]].concat(NS.LEVEL_IDS.map(l => [l, NS.LEVELS[l]]));
    let firstFilter = null;
    for (const [l, n] of lv) {
      const c = NS.countIn(s, cat, l, type, spirit), b = this.button((l === level ? "Showing " : "") + n + " (" + c + ")", () => this.listPage(cat, type, l, spirit), "", (l === level ? "Showing " : "Show ") + n.toLowerCase() + " recipes, " + c);
      filters.add(b); firstFilter = firstFilter || b;
    }
    const recs = list.map(r => this.button(r.title.replace(/_/g, "__") + " - " + NS.LEVELS[r.level] + (NS.isFav(s, r.id) ? ", favorite" : "") + (s.cooked[r.id] ? ", cooked" : ""), () => this.recipePage(r.id), NS.timeText(r) || ""));
    this.page("list", where, [this.label((level ? NS.LEVELS[level] + " recipes. " : "") + list.length + " recipes. Choose All, Easy, Medium or Hard to filter."), filters, ...recs,
      list.length ? null : this.label("No recipes match. Try another difficulty."), this.button("My favorite recipes (" + s.favorites.length + ")", () => this.favPage(), "Key V"), this.button("_Back", () => this.listBack())], recs[0] || firstFilter);
    this.say(where + ". " + (level ? NS.LEVELS[level] + " only. " : "") + list.length + " recipes." + (list.length ? " The first is " + list[0].title + "." : ""), true);
  }
  // ---- one recipe
  recipePage(id, note, keepOne) {
    const s = this.save(), r = NS.findRecipe(s, id); if (!r) { this.homePage(); return; }
    if (!keepOne || !this.rec || this.rec.id !== id) this.oneMode = false;
    this.rec = r; const one = this.oneMode ? NS.forOne(r) : null; NS.markViewed(s, id); this.persist();
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 6 }); box.get_style_context().add_class("card");
    box.pack_start(this.label(NS.facts(r), "big", true), false, false, 0);
    if (r.about) box.pack_start(this.label(r.about, "", true), false, false, 0);
    if (r.safety || r.doctor) { box.pack_start(this.label(r.cat === "remedies" ? "Safety and when to get help" : "Safety", "head"), false, false, 0); for (const l of NS.safetyLines(r)) box.pack_start(this.label(l, "big", true), false, false, 0); }
    box.pack_start(this.label(one ? "Ingredients for one person" : "Ingredients", "head"), false, false, 0);
    if (one) box.pack_start(this.label(one.note, "", true), false, false, 0);
    if (r.ingredients.length) for (const i of (one ? one.lines : r.ingredients)) box.pack_start(this.label("• " + i, "", true), false, false, 0);
    else box.pack_start(this.label(NS.ingredientsText(r), "", true), false, false, 0);
    box.pack_start(this.label("Steps", "head"), false, false, 0);
    r.steps.forEach((st, i) => box.pack_start(this.label((i + 1) + ". " + st, "", true), false, false, 0));
    if (r.notes) box.pack_start(this.label("Notes: " + r.notes, "", true), false, false, 0);
    box.pack_start(this.label("Nutrition facts", "head"), false, false, 0);
    for (const l of NS.nutritionLines(r)) box.pack_start(this.label(l, "", true), false, false, 0);
    box.pack_start(this.label("Source: " + NS.sourceOf(r) + (r.note ? " " + r.note + "." : ""), "", true), false, false, 0);
    const fav = NS.isFav(s, id);
    const row = new Gtk.FlowBox({ selection_mode: Gtk.SelectionMode.NONE, max_children_per_line: 4, min_children_per_line: 2, homogeneous: true });
    const cook = this.button(["remedies", "drinks"].indexOf(r.cat) >= 0 ? "_Make it step by step" : "_Cook step by step", () => this.cookPage(0), "Key C");
    this.favBtn = this.button(fav ? "Remove from _favorites" : "Add to _favorites", () => this.toggleFav(), "Key F");
    const canOne = !!NS.forOne(r);
    const oneBtn = canOne ? this.button(one ? "Show the _whole recipe (makes " + one.from + ")" : "Make it for _one person", () => this.toggleOne(), "Key O") : null;
    const btns = [cook, this.favBtn, oneBtn, this.button("_Read it all", () => this.say(NS.recipeSpeech(r), true), "Key R"), this.button("_Ingredients", () => this.say(this.ingText(r), true), "Key I"),
      this.button("_Nutrition facts", () => this.say(NS.nutritionLines(r).join(" "), true), "Key N"), this.button("I _cooked this", () => this.cooked(), "Key D"),
      this.button("Cop_y to share", () => this.copy(), "Key Y")];
    if (NS.USER_CATS.indexOf(r.cat) >= 0) btns.push(this.button("_Edit this recipe", () => this.editPage(r), "Key E"), this.button("Delete this recipe", () => this.deletePage(r)));
    btns.push(this.button("My favorite recipes (" + s.favorites.length + ")", () => this.favPage(), "Key V"), this.button("_Back", () => this.back()));
    btns.filter(Boolean).forEach(b => row.add(b));
    this.page("recipe", r.title, [row, box], cook);
    this.audio.play("food");
    this.say((note ? note + " " : "") + r.title + (fav ? ", one of your favorites" : "") + ". " + NS.facts(r) + (this.settings.autoRead && r.about ? " " + r.about : "") + (r.safety || r.doctor ? " Please read the safety notes. " + (r.alcohol ? "" : "Press R to hear the whole remedy with its safety notes.") : "") + " Press C to make it step by step, F to add to favorites, R to hear it all, or N for nutrition facts.", true);
  }
  toggleOne() {
    const r = this.rec; if (!r || !NS.forOne(r)) { this.audio.play("wrong"); this.say("This recipe does not say how many it makes, so it cannot be made smaller.", true); return; }
    this.oneMode = !this.oneMode; this.audio.play("step");
    this.recipePage(r.id, this.oneMode ? NS.forOneSpeech(r) : "Showing the whole recipe again, for " + NS.servingsOf(r) + ".", true);
  }
  ingText(r) { return this.oneMode && NS.forOne(r) ? NS.forOneSpeech(r) : NS.ingredientsText(r); }
  back() { if (this.listArgs && this.listArgs[0] === this.rec.cat) this.listPage(...this.listArgs); else if (this.fromPage) this.fromPage(); else this.sectionPage(this.rec.cat); }
  toggleFav() {
    const r = this.rec; if (!r) return;
    const on = NS.toggleFav(this.save(), r.id); this.persist();
    if (this.favBtn) { this.favBtn.set_label(on ? "Remove from _favorites" : "Add to _favorites"); this.name(this.favBtn, on ? "Remove from favorites" : "Add to favorites", "Key F"); }
    this.audio.play(on ? "sparkle" : "unsave");
    this.say(on ? "Added to your favorites. You can find it any time in My favorite recipes: press V from any page." + (this.user ? "" : " Make a profile to keep them.") : "Removed from your favorites.", true);
  }
  cooked() { const n = NS.markCooked(this.save(), this.rec.id); this.persist(); this.audio.play("saved"); this.say("Marked as cooked. You have cooked this " + (n === 1 ? "once" : n + " times") + ".", true); }
  copy() { Gtk.Clipboard.get(Gdk.atom_intern("CLIPBOARD", false)).set_text(NS.recipeCopy(this.rec), -1); this.audio.play("copy"); this.say("Copied. You can paste the recipe into a message or email.", true); }
  // ---- cook step by step
  cookPage(i) {
    const r = this.rec; if (!r) return;
    i = Math.max(0, Math.min(r.steps.length - 1, i)); this.step = i;
    const mins = NS.stepMinutes(r.steps[i]);
    const stepL = this.label("Step " + (i + 1) + " of " + r.steps.length + ": " + r.steps[i], "big", true);
    const next = this.button(i === r.steps.length - 1 ? "_Done cooking" : "_Next step", () => i === r.steps.length - 1 ? this.doneCooking() : this.moveStep(1), "Right arrow, N or Enter");
    const row = new Gtk.FlowBox({ selection_mode: Gtk.SelectionMode.NONE, max_children_per_line: 3, min_children_per_line: 2, homogeneous: true });
    [next, this.button("_Previous step", () => this.moveStep(-1), "Left arrow or P"), this.button("_Repeat", () => this.say(NS.stepSpeech(r, this.step), true), "R or Space"),
      this.button("_Ingredients", () => this.say(this.ingText(r), true), "Key I"), this.button(mins ? "Start a " + mins + " minute _timer" : "Kitchen _timer", () => mins ? this.startTimer(mins) : this.timerPage(0), "Key T"),
      this.button("_Back to the recipe", () => this.recipePage(r.id, "", true), "Escape")].forEach(b => row.add(b));
    this.page("cook", "Cooking: " + r.title, [stepL, row, this.timerEnd ? this.label(this.timerText(), "", true) : null], next);
    this.say(NS.stepSpeech(r, i) + (mins ? " Press T to start a " + mins + " minute timer." : ""), true);
  }
  moveStep(d) { const r = this.rec, n = this.step + d; if (n < 0 || n >= r.steps.length) { this.audio.play("wrong"); this.say(n < 0 ? "This is the first step." : "That was the last step. Press D or Done cooking when you are finished.", true); return; } this.audio.play("step"); this.cookPage(n); }
  doneCooking() { NS.markCooked(this.save(), this.rec.id); this.persist(); this.audio.play("saved"); this.recipePage(this.rec.id, "Well done! " + this.rec.title + " is marked as cooked."); }
  // ---- kitchen timer
  timerText() { const left = Math.max(0, Math.round((this.timerEnd - GLib.get_monotonic_time()) / 1e6)); return "Timer: " + Math.floor(left / 60) + " minutes " + (left % 60) + " seconds left."; }
  startTimer(mins) {
    this.stopTimer(true); this.timerEnd = GLib.get_monotonic_time() + mins * 60e6; this.timerWarned = mins <= 1;
    this.timerId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => this.tickTimer());
    this.audio.play("step"); this.say("Timer started for " + mins + (mins === 1 ? " minute." : " minutes."), true);
  }
  tickTimer() {
    const left = (this.timerEnd - GLib.get_monotonic_time()) / 1e6;
    if (left <= 60 && !this.timerWarned) { this.timerWarned = true; this.say("One minute left on the timer.", false); }
    if (left <= 0) { this.timerId = 0; this.timerEnd = 0; this.audio.play("timer"); this.say("Time is up! The timer is done.", true); return false; }
    if (this.pageId === "timer" && this.timerLabel) this.timerLabel.set_text(this.timerText());
    return true;
  }
  stopTimer(quiet) { if (this.timerId) GLib.source_remove(this.timerId); this.timerId = 0; const was = this.timerEnd; this.timerEnd = 0; if (!quiet && was) this.say("Timer stopped.", true); }
  timerPage(prefill) {
    const [eb, e] = this.entry("_Minutes:", false, prefill ? String(prefill) : "");
    const start = this.button("_Start the timer", () => { const m = parseFloat(e.get_text()); if (!(m > 0 && m <= 600)) { this.audio.play("wrong"); this.say("Type a number of minutes, from 1 to 600.", true); return; } this.startTimer(m); this.timerPage(0); });
    e.connect("activate", () => start.clicked());
    this.timerLabel = this.label(this.timerEnd ? this.timerText() : "No timer is running.", "big", true);
    this.page("timer", "Kitchen timer", [this.timerLabel, eb, start, this.button("Sto_p the timer", () => { this.stopTimer(); this.timerPage(0); }), this.button("Say the _time left", () => this.say(this.timerEnd ? this.timerText() : "No timer is running.", true)), this.button("_Back", () => this.homePage())], e);
    this.say("Kitchen timer. " + (this.timerEnd ? this.timerText() : "Type the minutes and press Enter.") + " The timer keeps running while you use the rest of the app.", true);
  }
  // ---- add or change a recipe
  editPage(r, cat) {
    this.editing = r;
    const [nb, name] = this.entry("_Name of the recipe:", false, r ? r.title : ""), [fb, from] = this.entry("Who it is _from (optional):", false, r ? r.from : "");
    const [cb, catC] = this.combo("_Section:", NS.USER_CATS.map(c => [c, NS.CATS[c].name]), r ? r.cat : (cat || "family"));
    const [tb, typeC] = this.combo("_Kind of meal:", [["", "Let the app guess"]].concat(NS.TYPE_IDS.map(t => [t, NS.TYPES[t]])), r ? r.type || "" : "");
    const [lb, levelC] = this.combo("_Difficulty:", NS.LEVEL_IDS.map(l => [l, NS.LEVELS[l]]), r ? r.level : "easy");
    const [sb, serves] = this.entry("_Makes (servings, optional):", false, r ? r.serves : ""), [mb, time] = this.entry("T_ime (optional):", false, r ? r.time : "");
    const [ib, ing] = this.textArea("_Ingredients, one on each line:", r ? r.ingredients.join("\n") : "", "Press Control Tab to leave this box");
    const [stb, steps] = this.textArea("_Steps, one on each line:", r ? r.steps.join("\n") : "", "Press Control Tab to leave this box");
    const [ob, notes] = this.textArea("N_otes (optional):", r ? r.notes : ""), [utb, nut] = this.textArea("Nutrition facts (optional):", r ? r.nutritionText : "", "If you leave this empty, the app estimates nutrition from the ingredients when it can");
    const saveB = this.button("Sa_ve the recipe", () => {
      const input = { title: name.get_text(), from: from.get_text(), cat: catC.get_active_id(), type: typeC.get_active_id(), level: levelC.get_active_id(), serves: serves.get_text(), time: time.get_text(),
        ingredients: this.text(ing), steps: this.text(steps), notes: this.text(notes), nutritionText: this.text(nut) };
      const err = NS.checkRecipe(input); if (err) { this.audio.play("wrong"); this.say(err, true); return; }
      const saved = NS.saveFamily(this.save(), input, r ? r.id : null); this.persist(); this.audio.play("saved");
      this.listArgs = null; this.fromPage = () => this.sectionPage(saved.cat);
      this.recipePage(saved.id, (r ? "Saved your changes to " : "Saved ") + saved.title + " in " + NS.CATS[saved.cat].name + "." + (this.user ? "" : " You are a guest, so make a profile to keep it."));
    });
    this.page("edit", r ? "Change " + r.title : "Add a recipe", [nb, fb, cb, tb, lb, sb, mb, ib, stb, ob, utb, saveB, this.button("_Cancel", () => r ? this.recipePage(r.id) : this.homePage())], name);
    this.say((r ? "Change this recipe." : "Add a recipe.") + " Type the name, then move with Tab. In the ingredient and step boxes, put one on each line, and press Control Tab to leave the box. Then choose Save the recipe.", true);
  }
  deletePage(r) {
    const no = this.button("_No, keep it", () => this.recipePage(r.id));
    this.page("delete", "Delete " + r.title + "?", [this.label("This removes the recipe from " + NS.CATS[r.cat].name + ". It cannot be undone."),
      this.button("_Yes, delete it", () => { NS.deleteFamily(this.save(), r.id); this.persist(); this.audio.play("unsave"); this.sectionPage(r.cat); this.say(r.title + " was deleted.", true); }), no], no);
    this.say("Delete " + r.title + "? This cannot be undone. Choose Yes or No.", true);
  }
  // ---- search, favorites, progress, old words
  searchPage(q) {
    const [eb, e] = this.entry("_Search for:", false, q || "");
    const go = this.button("_Search", () => this.searchPage(e.get_text()));
    e.connect("activate", () => go.clicked());
    const s = this.save(), found = q ? NS.search(s, q) : [];
    const btns = found.slice(0, 150).map(r => this.button(r.title.replace(/_/g, "__") + " - " + NS.CATS[r.cat].name.replace(" recipes", "") + ", " + NS.LEVELS[r.level], () => { this.listArgs = null; this.fromPage = () => this.searchPage(q); this.recipePage(r.id); }));
    this.page("search", "Search recipes", [eb, go, q ? this.label(found.length ? found.length + " recipes found" + (found.length > 150 ? "; here are the first 150." : ".") : "No recipes found for " + q + ".") : this.label("Type a dish or an ingredient, like chicken, apple or soup, and press Enter."), ...btns, this.button("_Back", () => this.homePage())], q && btns[0] ? btns[0] : e);
    this.say(q ? (found.length ? found.length + " recipes found for " + q + ". The first is " + found[0].title + "." : "No recipes found for " + q + ". Try another word.") : "Search recipes. Type a dish or an ingredient and press Enter.", true);
  }
  favPage() {
    const s = this.save(), groups = NS.favoritesByType(s), items = [], open = [];
    const count = groups.reduce((n, g) => n + g.recipes.length, 0);
    items.push(this.label(count ? "You have " + count + " favorite recipes, grouped by kind of meal. Choose one to open it." : "No favorites yet. On any recipe, choose Add to favorites, or press F. It will be waiting for you here."));
    for (const g of groups) {
      items.push(this.label(g.name + " (" + g.recipes.length + ")", "head"));
      for (const r of g.recipes) {
        const b = this.button(r.title.replace(/_/g, "__") + " - " + NS.CATS[r.cat].name.replace(" recipes", "") + ", " + NS.LEVELS[r.level], () => { this.listArgs = null; this.fromPage = () => this.favPage(); this.recipePage(r.id); }, "You can remove it from favorites on its page", r.title + ", " + g.name + ", " + NS.CATS[r.cat].name.replace(" recipes", "") + ", " + NS.LEVELS[r.level]);
        items.push(b); open.push(b);
      }
    }
    const back = this.button("_Back", () => this.homePage()); items.push(back);
    this.page("favs", "My favorite recipes", items, open[0] || back);
    this.say(count ? "My favorite recipes. You have " + count + ", in " + groups.map(g => g.name.toLowerCase() + " " + g.recipes.length).join(", ") + ". The first is " + groups[0].recipes[0].title + "." : "You have no favorites yet. On any recipe, press F or choose Add to favorites, and it will be waiting for you here.", true);
  }
  statsPage() {
    const lines = NS.progressLines(this.save()), back = this.button("_Back", () => this.homePage());
    this.page("stats", "My progress", lines.map(l => this.label(l, "", true)).concat([back]), back);
    this.say(lines.join(" "), true);
  }
  wordsPage() {
    const back = this.button("_Back", () => this.homePage());
    this.page("words", "Old cooking words", [this.label("Old recipes use words and measures that are not common today.")].concat(NS.OLD_WORDS.map(w => this.label(w[0] + ": " + w[1], "", true)), [back]), back);
    this.say("Old cooking words. " + NS.OLD_WORDS.slice(0, 3).map(w => w[0] + ": " + w[1]).join(" ") + " Use Shift Tab to read them all.", true);
  }
  accountPage() {
    const s = this.save(), items = [];
    let text;
    if (this.user) {
      text = "You are signed in as " + this.user + ". Your own recipes, favorites and progress save by themselves. " + s.family.length + " of your own recipes, " + s.favorites.length + " favorites.";
      items.push(this.label(text), this.button("_Save now", () => { saveStore(this.store); this.audio.play("saved"); this.say("Saved!", true); }),
        this.button("_Change my password", () => this.passwordPage()), this.button("S_witch person", () => this.signInPage()), this.button("Make a _new profile", () => this.newProfilePage()));
    } else {
      text = "You are a guest, so your recipes and favorites are not saved yet. Make a profile to keep them.";
      items.push(this.label(text), this.button("_Make a profile and keep my recipes", () => this.newProfilePage(true)), this.button("Sign _in", () => this.signInPage()));
    }
    items.push(this.button("_Back", () => this.homePage()));
    this.page("account", "Sign in and save progress", items, items[1]);
    this.say("Sign in and save progress. " + text, true);
  }
  passwordPage() {
    const u = this.store.users[this.user];
    const [ob, old] = this.entry("_Old password:", true), [pb, pin] = this.entry("_New password (empty for none):", true), [pb2, pin2] = this.entry("_Type the new password again:", true);
    const ok = this.button("_Change password", () => {
      if (u.salt && hashPin(old.get_text(), u.salt) !== u.hash) { this.audio.play("wrong"); this.say("The old password is not right.", true); return; }
      if (pin.get_text() !== pin2.get_text()) { this.audio.play("wrong"); this.say("The two new passwords are not the same.", true); return; }
      u.salt = pin.get_text() ? GLib.uuid_string_random() : ""; u.hash = u.salt ? hashPin(pin.get_text(), u.salt) : "";
      saveStore(this.store); this.say(u.salt ? "Your new password is saved." : "Your password is removed.", true); this.accountPage();
    });
    this.page("password2", "Change my password", (u.salt ? [ob] : []).concat([pb, pb2, ok, this.button("_Back", () => this.accountPage())]), u.salt ? old : pin);
    this.say("Change your password. " + (u.salt ? "Type your old password first." : "Type a new password, twice."), true);
  }
  settingsPage() {
    const st = this.settings;
    const check = (label, key, after) => { const c = Gtk.CheckButton.new_with_mnemonic(label); c.set_active(!!st[key]); this.name(c, label.replace(/_/g, "")); c.connect("toggled", () => { st[key] = c.get_active(); this.persist(); if (after) after(); this.audio.play("click"); }); return c; };
    const scale = (label, key, lo, hi) => { const box = new Gtk.Box({ spacing: 8 }), sc = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, lo, hi, 5); sc.set_value(st[key]); sc.set_hexpand(true);
      const l = Gtk.Label.new_with_mnemonic(label); l.set_mnemonic_widget(sc); this.name(sc, label.replace(/_/g, "").replace(/:$/, ""));
      sc.connect("value-changed", () => { st[key] = Math.round(sc.get_value()); this.persist(); }); box.pack_start(l, false, false, 0); box.pack_start(sc, true, true, 0); return box; };
    const first = check("_Voice (the app reads to you)", "speech");
    this.page("settings", "Settings", [first, check("Read the recipe's _description when it opens", "autoRead"), check("Read _buttons aloud as I move", "speakMenus"), scale("Voice _speed:", "rate", 90, 300),
      check("Sound _effects", "sounds"), scale("Effects _volume:", "effectsVolume", 0, 100), check("_Large text", "large", () => this.applyStyle()), check("_High contrast", "contrast", () => this.applyStyle()),
      this.label(this.user ? "Settings are saved for " + this.user + "." : "You are a guest: settings are not saved."), this.button("_Back", () => this.homePage())], first);
    this.say("Settings. Voice, sounds and text size. Press Escape when you are done.", true);
  }
  helpPage(back) {
    this.helpBack = back;
    const b = this.button("_Back", back), l = this.label(NS.HELP_TEXT, "", true);
    this.page("help", "Help", [l, b], b);
    this.say("Help. Press Shift Tab to read it, or Escape to go back. " + NS.HELP_TEXT.split("\n\n").slice(1, 3).join(" "), true);
  }
  // ---- keys
  onKey(ev) {
    const name = Gdk.keyval_name(ev.get_keyval()[1]) || "", st = this.settings;
    if (name === "F1") { if (this.pageId !== "help") this.helpPage(this.signedIn ? () => this.homePage() : () => this.signInPage()); return true; }
    if (name === "F2") { st.speech = !st.speech; this.persist(); if (!st.speech) this.speaker.stop(); this.speaker.say(st.speech ? "Voice on." : "Voice off.", true, st.rate); return true; }
    if (name === "F3") { st.sounds = !st.sounds; this.persist(); this.say(st.sounds ? "Sound effects on." : "Sound effects off.", true); return true; }
    if (name === "Escape") {
      this.speaker.stop(); const id = this.pageId;
      if (id === "help") this.helpBack();
      else if (id === "password" || id === "newprofile") this.signInPage();
      else if (id === "password2") this.accountPage();
      else if (id === "cook" || id === "delete") this.recipePage(this.rec.id, "", true);
      else if (id === "recipe") this.back();
      else if (id === "list") this.listBack();
      else if (id === "spirits") this.sectionPage("drinks");
      else if (id === "edit") { if (this.editing) this.recipePage(this.editing.id); else this.homePage(); }
      else if (id !== "signin" && id !== "home") this.homePage();
      return true;
    }
    const focus = this.win.get_focus();
    if (focus instanceof Gtk.Entry || focus instanceof Gtk.TextView) return false;
    if (ev.get_state()[1] & (Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.MOD1_MASK)) return false;
    const k = name.length === 1 ? name.toLowerCase() : name.replace("KP_", "");
    if (k === "v" && this.signedIn && this.pageId !== "favs" && this.pageId !== "edit") { this.audio.play("click", 0.5); this.favPage(); return true; }
    if (this.pageId === "home") {
      const cat = NS.CAT_IDS.find(c => NS.CATS[c].key === k);
      if (cat) { this.audio.play("click", 0.5); this.sectionPage(cat); return true; }
      const m = { a: () => this.editPage(null), s: () => this.searchPage(), t: () => this.timerPage(0), w: () => this.wordsPage(), p: () => this.statsPage() };
      if (m[k]) { m[k](); return true; }
    }
    if (this.pageId === "section" && k === "a" && NS.USER_CATS.indexOf(this.cat) >= 0) { this.editPage(null, this.cat); return true; }
    if (this.pageId === "recipe" && this.rec) {
      const r = this.rec, m = { c: () => this.cookPage(0), f: () => this.toggleFav(), r: () => this.say(NS.recipeSpeech(r), true), i: () => this.say(this.ingText(r), true), o: () => this.toggleOne(),
        n: () => this.say(NS.nutritionLines(r).join(" "), true), d: () => this.cooked(), y: () => this.copy(), e: () => { if (NS.USER_CATS.indexOf(r.cat) >= 0) this.editPage(r); } };
      if (m[k]) { m[k](); return true; }
    }
    if (this.pageId === "cook" && this.rec) {
      const last = this.step === this.rec.steps.length - 1;
      const m = { Right: () => this.moveStep(1), n: () => this.moveStep(1), Left: () => this.moveStep(-1), p: () => this.moveStep(-1), r: () => this.say(NS.stepSpeech(this.rec, this.step), true),
        space: () => this.say(NS.stepSpeech(this.rec, this.step), true), i: () => this.say(this.ingText(this.rec), true), d: () => this.doneCooking(),
        t: () => { const m2 = NS.stepMinutes(this.rec.steps[this.step]); if (m2) this.startTimer(m2); else this.timerPage(0); } };
      if (k === "Return" && !(focus instanceof Gtk.Button)) { if (last) this.doneCooking(); else this.moveStep(1); return true; }
      if (m[k]) { m[k](); return true; }
    }
    return false;
  }
  quit() { this.stopTimer(true); this.audio.stopAll(); this.speaker.close(); this.persist(); this.win.destroy(); }
}

// A check for tests: open every page on a hidden screen, then quit.
function selfTest(w) {
  w.useProfile(null);
  for (const c of NS.CAT_IDS) { w.sectionPage(c); }
  const t = NS.typesIn(w.save(), "new")[0]; w.listPage("new", t.id, null); w.listPage("new", t.id, "easy");
  for (const c of ["remedies", "drinks"]) { const k = NS.typesIn(w.save(), c)[0]; w.listPage(c, k.id, null); }
  w.spiritPage(); if (w.pageId !== "spirits") throw new Error("liquor page");
  w.listPage("drinks", "mixed", null, "jack"); w.listPage("drinks", "mixed", "easy", "bacardi");
  const jd = NS.recipesIn(w.save(), "drinks", null, "mixed", "jack")[0]; w.listPage("drinks", "mixed", null, "jack"); w.recipePage(jd.id); w.back();
  if (w.pageId !== "list" || w.listArgs[3] !== "jack") throw new Error("back from a drink goes to its liquor list");
  w.listBack(); if (w.pageId !== "spirits") throw new Error("back from a liquor list goes to the liquors");
  const big = NS.RECIPES.find(x => NS.servingsOf(x) > 2 && x.ingredients.length); w.recipePage(big.id); w.toggleOne(); if (!w.oneMode) throw new Error("one person mode"); w.cookPage(0); w.recipePage(big.id, "", true); w.toggleOne();
  w.sectionPage("one"); w.listPage("one", null, "easy");
  const rm = NS.recipesIn(w.save(), "remedies", null, "headache")[0]; w.recipePage(rm.id); w.cookPage(0);
  const r = NS.recipesIn(w.save(), "classic", "medium")[0]; w.recipePage(r.id); w.toggleFav(); if (!NS.isFav(w.save(), r.id)) throw new Error("favorite not saved");
  w.cookPage(0); w.moveStep(1); w.moveStep(-1); w.doneCooking(); if (!w.save().cooked[r.id]) throw new Error("cooked not saved");
  w.copy(); w.favPage(); if (NS.favoritesByType(w.save()).length < 1) throw new Error("favorites tab is empty"); w.searchPage("chicken"); w.statsPage(); w.wordsPage(); w.accountPage(); w.settingsPage(); w.helpPage(() => {});
  w.timerPage(5); w.startTimer(1); w.stopTimer(true);
  const mine = NS.saveFamily(w.save(), { title: "Test Pie", cat: "mine", level: "easy", ingredients: "1 cup flour\n2 eggs", steps: "Mix.\nBake." }, null);
  w.recipePage(mine.id); w.editPage(mine); w.deletePage(mine); NS.deleteFamily(w.save(), mine.id);
  w.signInPage(); w.newProfilePage(); w.homePage();
  print("SELFTEST OK " + NS.RECIPES.length + " recipes: " + ["old", "classic", "new"].map(c => NS.countIn(w.save(), c) + " " + c).join(", "));
  w.quit();
}
const app = new Gtk.Application({ application_id: APP_ID, flags: Gio.ApplicationFlags.FLAGS_NONE });
let main = null;
app.connect("activate", () => {
  if (main) { main.win.present(); return; }
  main = new Win(app);
  if (GLib.getenv("SONA_RECIPE_SELFTEST")) GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { try { selfTest(main); } catch (e) { print("SELFTEST FAILED " + e + "\n" + e.stack); main.quit(); } return false; });
});
app.run([System.programInvocationName].concat(ARGV));
