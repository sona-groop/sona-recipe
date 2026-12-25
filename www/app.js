// SPDX-License-Identifier: AGPL-3.0-or-later
// Always Delicious With Sona for phones (Android), Windows and web browsers (iPhone too).
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The recipes, rules and sounds are the same files the Linux app uses.
"use strict";
const NAME = "Always Delicious With Sona";
const $ = id => document.getElementById(id);
const native = window.AppNative || null;
const KEY = "sonarecipe";
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.users) return v; } catch (e) { /* none yet */ } return { last: null, users: {} }; }
const P = load();
function persist() { if (!user) return; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { say("Could not save. The storage for this app may be full.", true); } }
const DEFAULTS = { speech: true, autoRead: true, rate: 1, sounds: true, effectsVolume: 80, music: false, musicVolume: 25, big: false, contrast: false };
function fillSettings(s) { s = s || {}; for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k]; for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k]; return s; }
let user = null, signedIn = false, S = fillSettings({}), guestSave = newSave();
const prof = () => user ? P.users[user] : null;
function save() { const p = prof(); if (!p) { guestSave = fixSave(guestSave); return guestSave; } p.save = fixSave(p.save); return p.save; }
async function hashPin(pin, salt) {
  const text = salt + ":" + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return "f" + h.toString(16);
}

// ---- Speech: the device's voice reads to you (unless turned off).
let lastText = "", alt = false;
function say(text, urgent) {
  if (!text) return;
  lastText = text; alt = !alt;
  $("status").textContent = text + (alt ? "" : " ");
  if (!S.speech) return;
  if (native && native.speak) native.speak(text, S.rate, !!urgent);
  else if (window.speechSynthesis) { if (urgent) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = S.rate; u.lang = "en-US"; speechSynthesis.speak(u); }
}
function hush() { if (native && native.stop) native.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }

// ---- Sound: effects made when first needed; the tune is made in the background.
let ac = null; const buffers = {}; let musicSrc = null, musicGain = null, song = null; const pending = {};
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SK.SOUND_RATE }); } catch (e) { try { ac = new AudioContext(); } catch (e2) { ac = null; } } }
  if (ac && ac.state === "suspended") ac.resume();
  return ac;
}
function toBuffer(b) { const a = audio(); if (!a) return null; const buf = a.createBuffer(2, b.l.length, SK.SOUND_RATE); buf.copyToChannel(b.l, 0); buf.copyToChannel(b.r, 1); return buf; }
let worker = null;
try {
  const src = "var SKIT=(" + SonaSoundKit.toString() + ")();onmessage=function(e){var b=SKIT.makeMusic(e.data);postMessage({name:e.data,l:b.l,r:b.r},[b.l.buffer,b.r.buffer]);};";
  worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  worker.onmessage = e => { buffers["m:" + e.data.name] = toBuffer(e.data); delete pending[e.data.name]; if (song === e.data.name) { song = null; music(e.data.name); } };
} catch (e) { worker = null; }
function play(name, vol) {
  if (!S.sounds) return; const a = audio(); if (!a) return;
  if (!buffers[name]) buffers[name] = toBuffer(SK.makeSound(name));
  if (!buffers[name]) return;
  const src = a.createBufferSource(); src.buffer = buffers[name];
  const g = a.createGain(); g.gain.value = (vol === undefined ? 1 : vol) * S.effectsVolume / 100;
  src.connect(g).connect(a.destination); src.start();
}
function stopMusic() { if (musicSrc) { try { musicSrc.stop(); } catch (e) { /* already stopped */ } musicSrc = null; } }
function music(name) {
  if (song === name && musicSrc) return;
  stopMusic(); song = name;
  if (!name || !S.music) return;
  const a = audio(); if (!a) return;
  const b = buffers["m:" + name];
  if (!b) { if (worker) { if (!pending[name]) { pending[name] = 1; worker.postMessage(name); } } else setTimeout(() => { if (song === name) { buffers["m:" + name] = toBuffer(SK.makeMusic(name)); song = null; music(name); } }, 400); return; }
  musicSrc = a.createBufferSource(); musicSrc.buffer = b; musicSrc.loop = true;
  musicGain = a.createGain(); musicGain.gain.value = S.musicVolume / 100;
  musicSrc.connect(musicGain).connect(a.destination); musicSrc.start();
}
function refreshMusic() { const s = song; stopMusic(); song = null; music(s); }
function applyLooks() { document.body.classList.toggle("contrast", !!S.contrast); document.body.classList.toggle("big", !!S.big); }

// ---- Building pages ----------------------------------------------------------------------------
let backFn = null, pageId = "";
function el(tag, props, kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) { if (k === "text") e.textContent = props[k]; else if (k === "cls") e.className = props[k]; else e.setAttribute(k, props[k]); }
  for (const kid of kids || []) if (kid) e.appendChild(kid);
  return e;
}
function btn(label, fn, desc, aria) {
  const b = el("button", { type: "button", text: label });
  if (aria || desc) b.setAttribute("aria-label", (aria || label) + (desc ? ". " + desc : ""));
  b.addEventListener("click", () => { audio(); play("click", 0.5); fn(); });
  return b;
}
const p_ = (text, cls) => el("p", { text: text, cls: cls || "" });
const h2 = text => el("h2", { text: text });
function field(label, id, value, kind) {
  const inp = kind === "area" ? el("textarea", { id: id, rows: "5" }) : el("input", { type: kind || "text", id: id, autocomplete: "off" });
  inp.value = value || ""; return [el("label", { for: id, text: label }), inp];
}
function select(label, id, items, value) {
  const s = el("select", { id: id }); for (const [v, t] of items) { const o = el("option", { value: v, text: t }); if (v === value) o.selected = true; s.appendChild(o); }
  return [el("label", { for: id, text: label }), s];
}
function page(id, title, kids, focus, back) {
  pageId = id; backFn = back || null;
  const m = $("main"); m.innerHTML = "";
  const h = el("h1", { text: title, tabindex: "-1" }); m.appendChild(h);
  for (const k of kids.flat()) if (k) m.appendChild(k);
  document.title = title + " - " + NAME; (focus || h).focus(); window.scrollTo(0, 0);
}

// ---- Sign in ---------------------------------------------------------------------------------------
function signInPage(first) {
  user = null; signedIn = false;
  const names = Object.keys(P.users).sort((a, b) => (b === P.last) - (a === P.last) || a.localeCompare(b));
  const people = names.map(n => btn(n, () => signIn(n), (P.users[n].salt ? "Has a password. " : "") + fixSave(P.users[n].save).family.length + " of your own recipes", "Sign in as " + n));
  const fresh = btn("New person", () => newPersonPage(), "Make a profile to save your recipes, favorites and progress");
  page("signin", "Who is cooking today?", [p_(names.length ? "Choose your name. Your recipes, favorites, progress and settings are saved for you." : "Make a profile to save your own recipes, favorites and progress, or continue as a guest."),
    ...people, fresh, btn("Continue as a guest", () => useProfile(null), "Nothing is saved"), btn("Help", () => helpPage(() => signInPage()))], people[0] || fresh);
  say((first ? "Welcome to " + NAME + "! " : "") + "Who is cooking today? Choose your name, make a new profile, or continue as a guest.", true);
}
function signIn(n) {
  const u = P.users[n]; if (!u.salt) { useProfile(n); return; }
  const [l, inp] = field("Password", "pw", "", "password");
  const go = async () => { if (await hashPin(inp.value, u.salt) === u.hash) useProfile(n); else { play("wrong"); say("That password is not right. Try again.", true); inp.value = ""; inp.focus(); } };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  page("password", "Password for " + n, [l, inp, btn("Sign in", go), btn("Back", () => signInPage())], inp, () => signInPage());
  say("Type the password for " + n + ", then press Sign in.", true);
}
function newPersonPage(keepGuest) {
  const [nl, name] = field("Your name", "nm"), [l1, pw] = field("Password (you can leave it empty)", "p1", "", "password"), [l2, pw2] = field("Type the password again", "p2", "", "password");
  name.maxLength = 30;
  const make = btn("Make my profile", async () => {
    const n = name.value.trim(); let err = "";
    if (!n) err = "Type your name first."; else if (Object.keys(P.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + "."; else if (pw.value !== pw2.value) err = "The two passwords are not the same.";
    if (err) { play("wrong"); say(err, true); return; }
    const salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : "", keep = keepGuest && !user;
    P.users[n] = { salt: salt, hash: salt ? await hashPin(pw.value, salt) : "", settings: keep ? S : fillSettings({}), save: keep ? guestSave : newSave() };
    user = n; persist(); useProfile(n, true);
  });
  page("newperson", "New profile", [nl, name, l1, pw, l2, pw2, make, btn("Back", () => signInPage())], name, () => signInPage());
  say("Let's make your profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
}
function useProfile(n, fresh) {
  user = n; signedIn = true;
  if (n) { const u = P.users[n]; u.settings = fillSettings(u.settings); u.save = fixSave(u.save); S = u.settings; P.last = n; persist(); }
  else if (!fresh) { S = fillSettings({}); guestSave = newSave(); }
  applyLooks();
  homePage(n ? (fresh ? "Welcome, " + n + "!" : "Welcome back, " + n + "!") : "Hello, guest! Your recipes and favorites won't be saved.");
}

// ---- Home, sections, lists ----------------------------------------------------------------------------
function homePage(greet) {
  const s = save();
  const secs = CAT_IDS.map(c => btn(catKey(c) + ". " + CATS[c].name + " (" + countIn(s, c) + ")", () => sectionPage(c), CATS[c].about));
  const favs = btn("My favorite recipes (" + s.favorites.length + ")", favPage, "Key V, from any page. The recipes you add to favorites"); favs.className = "main";
  page("home", (user ? user + "'s " : "") + "Always Delicious With Sona", [timerEnd ? p_(timerText(), "big") : null, favs, ...secs,
    btn("Add a recipe", () => editPage(null), "Key A. Add a family recipe or one of your own"), btn("Search recipes", () => searchPage(), "Key S"),
    btn("Kitchen timer", () => timerPage(0), "Key T"), btn("Old cooking words", wordsPage, "Key W"), btn("My progress", statsPage, "Key P"), btn("Sign in and save progress", accountPage),
    btn("Settings", settingsPage), btn("Help", () => helpPage(() => homePage())), btn(user ? "Sign out" : "Sign in", () => signInPage())], secs[0], () => signInPage());
  say((greet ? greet + " " : "") + "Choose My favorite recipes, or old, classic, new, family or my recipes, home remedies, drinks, meals for one, lighter recipes for weight loss, diabetes-friendly recipes, desserts, or breads and pastries. Press Add a recipe to add your own, or Search.", true);
}
let curCat = "old", listArgs = null, fromFn = null, rec = null, step = 0, favB = null;
function sectionPage(cat) {
  curCat = cat; const s = save(), types = typesIn(s, cat), total = countIn(s, cat);
  const all = btn("All kinds of meals (" + total + ")", () => listPage(cat, null, null));
  const tb = types.map(t => cat === "drinks" && t.id === "mixed" ? btn(t.name + " (" + t.count + ")", spiritPage, "Choose by liquor, like Jack Daniel's, Evan Williams or Bacardi") : btn(t.name + " (" + t.count + ")", () => listPage(cat, t.id, null)));
  const add = USER_CATS.indexOf(cat) >= 0 ? btn("Add a recipe here", () => editPage(null, cat), "Key A") : null;
  page("section", CATS[cat].name, [p_(CATS[cat].about), all, ...tb, add, btn("Back", () => homePage())], total ? (tb[0] || all) : add, () => homePage());
  say(CATS[cat].name + ". " + (total ? total + " recipes in " + types.length + " kinds of meals." : "No recipes here yet. Choose Add a recipe here."), true);
}
// Mixed drinks: choose the liquor you have, then see the drinks you can make with it.
function spiritPage() {
  curCat = "drinks"; const s = save(), sp = spiritsIn(s), total = countIn(s, "drinks", null, "mixed");
  const all = btn("All mixed drinks (" + total + ")", () => listPage("drinks", "mixed", null));
  const sb = sp.map(x => btn(x.name + " (" + x.count + ")", () => listPage("drinks", "mixed", null, x.id), SPIRITS[x.id].about));
  page("spirits", kindName("drinks", "mixed"), [p_("For adults 21 and over. Choose the liquor you have, like Jack Daniel's, Evan Williams or Bacardi, to see the drinks you can make with it. A drink with more than one liquor is in each of their lists."), all, ...sb, btn("Back", () => sectionPage("drinks"))], sb[0] || all, () => sectionPage("drinks"));
  say("Mixed drinks with alcohol, for adults 21 and over. " + total + " drinks in " + sp.length + " lists by liquor. The first is " + (sp[0] ? sp[0].name : "All mixed drinks") + ".", true);
}
function listPage(cat, type, level, spirit) {
  listArgs = [cat, type, level, spirit]; fromFn = null;
  const s = save(), list = recipesIn(s, cat, level, type, spirit), where = spirit ? SPIRITS[spirit].name + ", mixed drinks" : kindName(cat, type) + ", " + CATS[cat].name.toLowerCase();
  const back = cat === "drinks" && type === "mixed" ? spiritPage : () => sectionPage(cat);
  const filters = el("div", { cls: "row", role: "group", "aria-label": "Difficulty" }, [[null, "All"]].concat(LEVEL_IDS.map(l => [l, LEVELS[l]])).map(([l, n]) => {
    const b = btn(n + " (" + countIn(s, cat, l, type, spirit) + ")", () => listPage(cat, type, l, spirit)); b.setAttribute("aria-pressed", l === level ? "true" : "false"); return b; }));
  const items = list.map(r => btn(r.title + " - " + LEVELS[r.level] + (isFav(s, r.id) ? ", favorite" : "") + (s.cooked[r.id] ? ", cooked" : ""), () => recipePage(r.id), timeText(r)));
  page("list", where, [p_((level ? LEVELS[level] + " recipes. " : "") + list.length + " recipes."), filters, ...items, list.length ? null : p_("No recipes match. Try another difficulty."), btn("My favorite recipes (" + s.favorites.length + ")", favPage, "Key V"), btn("Back", back)], items[0] || filters.firstChild, back);
  say(where + ". " + (level ? LEVELS[level] + " only. " : "") + list.length + " recipes." + (list.length ? " The first is " + list[0].title + "." : ""), true);
}

// ---- One recipe ---------------------------------------------------------------------------------------
let oneMode = false;
function recipePage(id, note, keepOne) {
  const s = save(), r = findRecipe(s, id); if (!r) { homePage(); return; }
  if (!keepOne || !rec || rec.id !== id) oneMode = false;
  rec = r; const one = oneMode ? forOne(r) : null; markViewed(s, id); persist();
  const fav = isFav(s, id), user_ = USER_CATS.indexOf(r.cat) >= 0;
  favB = btn(fav ? "Remove from favorites" : "Add to favorites", toggleFavorite, "Key F"); favB.className = "fav";
  const cook = btn(["remedies", "drinks"].indexOf(r.cat) >= 0 ? "Make it step by step" : "Cook step by step", () => cookPage(0), "Key C");
  const oneB = forOne(r) ? btn(one ? "Show the whole recipe (makes " + one.from + ")" : "Make it for one person", toggleOne, "Key O") : null;
  if (oneB) oneB.setAttribute("aria-pressed", one ? "true" : "false");
  const row = el("div", { cls: "row" }, [cook, favB, oneB, btn("Read it all", () => say(recipeSpeech(r), true), "Key R"), btn("Ingredients", () => say(ingText(r), true), "Key I"),
    btn("Nutrition facts", () => say(nutritionLines(r).join(" "), true), "Key N"), btn("I cooked this", cookedIt, "Key D"), btn("Copy to share", copyRecipe, "Key Y"),
    user_ ? btn("Edit this recipe", () => editPage(r), "Key E") : null, user_ ? btn("Delete this recipe", () => deletePage(r)) : null, btn("My favorite recipes (" + s.favorites.length + ")", favPage, "Key V"), btn("Back", goBack, "Escape")]);
  const safe = r.safety || r.doctor ? el("div", { cls: "safety", role: "note" }, [h2(r.cat === "remedies" ? "Safety and when to get help" : "Safety"), ...safetyLines(r).map(l => p_(l))]) : null;
  const card = el("section", { cls: "card", "aria-label": "Recipe" }, [p_(facts(r), "big"), r.about ? p_(r.about) : null, safe, h2(one ? "Ingredients for one person" : "Ingredients"), one ? p_(one.note) : null,
    r.ingredients.length ? el("ul", {}, (one ? one.lines : r.ingredients).map(i => el("li", { text: i }))) : p_(ingredientsText(r)), h2("Steps"), el("ol", {}, r.steps.map(t => el("li", { text: t }))),
    r.notes ? p_("Notes: " + r.notes) : null, h2("Nutrition facts"), ...nutritionLines(r).map(l => p_(l)), p_("Source: " + sourceOf(r) + (r.note ? " " + r.note + "." : ""), "source")]);
  page("recipe", r.title, [row, card], cook, goBack);
  play("food");
  say((note ? note + " " : "") + r.title + (fav ? ", one of your favorites" : "") + ". " + facts(r) + (S.autoRead && r.about ? " " + r.about : "") + (r.safety || r.doctor ? " Please read the safety notes." : "") + " Choose Make it step by step, Add to favorites, Read it all, or Nutrition facts.", true);
}
function toggleOne() {
  if (!rec || !forOne(rec)) { play("wrong"); say("This recipe does not say how many it makes, so it cannot be made smaller.", true); return; }
  oneMode = !oneMode; play("step");
  recipePage(rec.id, oneMode ? forOneSpeech(rec) : "Showing the whole recipe again, for " + servingsOf(rec) + ".", true);
}
function ingText(r) { return oneMode && forOne(r) ? forOneSpeech(r) : ingredientsText(r); }
function goBack() { if (fromFn) fromFn(); else if (listArgs && rec && listArgs[0] === rec.cat) listPage(...listArgs); else sectionPage(rec ? rec.cat : curCat); }
function toggleFavorite() {
  if (!rec) return;
  const on = toggleFav(save(), rec.id); persist();
  favB.textContent = on ? "Remove from favorites" : "Add to favorites"; favB.setAttribute("aria-label", favB.textContent + ". Key F");
  play(on ? "sparkle" : "unsave");
  say(on ? "Added to your favorites. You can find it any time in My favorite recipes, the first button on the home page, or press V." + (user ? "" : " Make a profile to keep them.") : "Removed from your favorites.", true);
}
function cookedIt() { const n = markCooked(save(), rec.id); persist(); play("saved"); say("Marked as cooked. You have cooked this " + (n === 1 ? "once" : n + " times") + ".", true); }
async function copyRecipe() {
  const text = recipeCopy(rec); let ok = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; } } catch (e) { ok = false; }
  if (!ok) { const t = el("textarea", { "aria-hidden": "true" }); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); try { ok = document.execCommand("copy"); } catch (e) { ok = false; } t.remove(); }
  if (ok) { play("copy"); say("Copied. You can paste the recipe into a message or email.", true); } else { play("wrong"); say("This device would not let the app copy.", true); }
}

// ---- Cook step by step and the kitchen timer --------------------------------------------------------------
function cookPage(i) {
  const r = rec; i = Math.max(0, Math.min(r.steps.length - 1, i)); step = i;
  const last = i === r.steps.length - 1, mins = stepMinutes(r.steps[i]);
  const next = btn(last ? "Done cooking" : "Next step", () => last ? doneCooking() : moveStep(1), "Right arrow, N or Enter"); next.className = "main";
  page("cook", "Cooking: " + r.title, [p_("Step " + (i + 1) + " of " + r.steps.length + ": " + r.steps[i], "big step"), el("div", { cls: "row" }, [next, btn("Previous step", () => moveStep(-1), "Left arrow or P"),
    btn("Repeat", () => say(stepSpeech(r, step), true), "R or Space"), btn("Ingredients", () => say(ingText(r), true), "Key I"),
    btn(mins ? "Start a " + mins + " minute timer" : "Kitchen timer", () => mins ? startTimer(mins) : timerPage(0), "Key T"), btn("Back to the recipe", () => recipePage(r.id, "", true), "Escape")]),
    timerEnd ? p_(timerText()) : null], next, () => recipePage(r.id, "", true));
  say(stepSpeech(r, i) + (mins ? " Press T to start a " + mins + " minute timer." : ""), true);
}
function moveStep(d) { const n = step + d; if (n < 0 || n >= rec.steps.length) { play("wrong"); say(n < 0 ? "This is the first step." : "That was the last step. Choose Done cooking when you are finished.", true); return; } play("step"); cookPage(n); }
function doneCooking() { markCooked(save(), rec.id); persist(); play("saved"); recipePage(rec.id, "Well done! " + rec.title + " is marked as cooked."); }
let timerEnd = 0, timerTick = 0, timerWarned = false;
function timerText() { const left = Math.max(0, Math.round((timerEnd - Date.now()) / 1000)); return "Timer: " + Math.floor(left / 60) + " minutes " + (left % 60) + " seconds left."; }
function startTimer(mins) {
  stopTimer(true); timerEnd = Date.now() + mins * 60000; timerWarned = mins <= 1;
  timerTick = setInterval(() => {
    const left = (timerEnd - Date.now()) / 1000;
    if (left <= 60 && !timerWarned) { timerWarned = true; say("One minute left on the timer.", false); }
    if (left <= 0) { stopTimer(true); play("timer"); say("Time is up! The timer is done.", true); if (native && native.announce) native.announce("Time is up!"); }
    else if (pageId === "timer" && $("timerleft")) $("timerleft").textContent = timerText();
  }, 1000);
  if (native && native.keepAwake) native.keepAwake(true);
  play("step"); say("Timer started for " + mins + (mins === 1 ? " minute." : " minutes."), true);
}
function stopTimer(quiet) { if (timerTick) clearInterval(timerTick); timerTick = 0; const was = timerEnd; timerEnd = 0; if (native && native.keepAwake) native.keepAwake(false); if (!quiet && was) say("Timer stopped.", true); }
function timerPage(prefill) {
  const [l, inp] = field("Minutes", "mins", prefill ? String(prefill) : "", "number");
  const go = () => { const m = parseFloat(inp.value); if (!(m > 0 && m <= 600)) { play("wrong"); say("Type a number of minutes, from 1 to 600.", true); return; } startTimer(m); timerPage(0); };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  page("timer", "Kitchen timer", [el("p", { id: "timerleft", cls: "big", text: timerEnd ? timerText() : "No timer is running.", "aria-live": "off" }), l, inp, btn("Start the timer", go),
    btn("Stop the timer", () => { stopTimer(); timerPage(0); }), btn("Say the time left", () => say(timerEnd ? timerText() : "No timer is running.", true)), btn("Back", () => homePage())], inp, () => homePage());
  say("Kitchen timer. " + (timerEnd ? timerText() : "Type the minutes and press Start.") + " The timer keeps running while you use the rest of the app.", true);
}

// ---- Add or change a recipe ----------------------------------------------------------------------------
function editPage(r, cat) {
  const f = (label, id, v, k) => field(label, id, v, k);
  const name = f("Name of the recipe", "e_title", r ? r.title : ""), from = f("Who it is from (optional)", "e_from", r ? r.from : "");
  const sec = select("Section", "e_cat", USER_CATS.map(c => [c, CATS[c].name]), r ? r.cat : (cat || "family"));
  const type = select("Kind of meal", "e_type", [["", "Let the app guess"]].concat(TYPE_IDS.map(t => [t, TYPES[t]])), r ? r.type || "" : "");
  const level = select("Difficulty", "e_level", LEVEL_IDS.map(l => [l, LEVELS[l]]), r ? r.level : "easy");
  const serves = f("Makes (servings, optional)", "e_serves", r ? r.serves : ""), time = f("Time (optional)", "e_time", r ? r.time : "");
  const ing = f("Ingredients, one on each line", "e_ing", r ? r.ingredients.join("\n") : "", "area"), steps = f("Steps, one on each line", "e_steps", r ? r.steps.join("\n") : "", "area");
  const notes = f("Notes (optional)", "e_notes", r ? r.notes : "", "area"), nut = f("Nutrition facts (optional; leave empty and the app estimates them when it can)", "e_nut", r ? r.nutritionText : "", "area");
  const saveB = btn("Save the recipe", () => {
    const v = id => $(id).value;
    const input = { title: v("e_title"), from: v("e_from"), cat: v("e_cat"), type: v("e_type"), level: v("e_level"), serves: v("e_serves"), time: v("e_time"), ingredients: v("e_ing"), steps: v("e_steps"), notes: v("e_notes"), nutritionText: v("e_nut") };
    const err = checkRecipe(input); if (err) { play("wrong"); say(err, true); return; }
    const saved = saveFamily(save(), input, r ? r.id : null); persist(); play("saved");
    listArgs = null; fromFn = () => sectionPage(saved.cat);
    recipePage(saved.id, (r ? "Saved your changes to " : "Saved ") + saved.title + " in " + CATS[saved.cat].name + "." + (user ? "" : " You are a guest, so make a profile to keep it."));
  });
  saveB.className = "main";
  page("edit", r ? "Change " + r.title : "Add a recipe", [name, from, sec, type, level, serves, time, ing, steps, notes, nut, saveB, btn("Cancel", () => r ? recipePage(r.id) : homePage())], name[1], () => r ? recipePage(r.id) : homePage());
  say((r ? "Change this recipe." : "Add a recipe.") + " Type the name, then fill in the other boxes. Put one ingredient and one step on each line. Then choose Save the recipe.", true);
}
function deletePage(r) {
  const no = btn("No, keep it", () => recipePage(r.id));
  page("delete", "Delete " + r.title + "?", [p_("This removes the recipe from " + CATS[r.cat].name + ". It cannot be undone."),
    btn("Yes, delete it", () => { deleteFamily(save(), r.id); persist(); play("unsave"); sectionPage(r.cat); say(r.title + " was deleted.", true); }), no], no, () => recipePage(r.id));
  say("Delete " + r.title + "? This cannot be undone. Choose Yes or No.", true);
}

// ---- Search, favorites, progress, words, account, settings, help -------------------------------------------
function searchPage(q) {
  const [l, inp] = field("Search for", "q", q || "");
  const go = () => searchPage(inp.value);
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  const s = save(), found = q ? search(s, q) : [];
  const items = found.slice(0, 150).map(r => btn(r.title + " - " + CATS[r.cat].name.replace(" recipes", "") + ", " + LEVELS[r.level], () => { listArgs = null; recipePage(r.id); fromFn = () => searchPage(q); }));
  page("search", "Search recipes", [l, inp, btn("Search", go), p_(q ? (found.length ? found.length + " recipes found" + (found.length > 150 ? "; here are the first 150." : ".") : "No recipes found for " + q + ".") : "Type a dish or an ingredient, like chicken, apple or soup."), ...items, btn("Back", () => homePage())], q && items[0] ? items[0] : inp, () => homePage());
  say(q ? (found.length ? found.length + " recipes found for " + q + ". The first is " + found[0].title + "." : "No recipes found for " + q + ". Try another word.") : "Search recipes. Type a dish or an ingredient and press Enter.", true);
}
function favPage() {
  const s = save(), groups = favoritesByType(s), kids = [], open = [];
  const count = groups.reduce((n, g) => n + g.recipes.length, 0);
  kids.push(p_(count ? "You have " + count + " favorite recipes, grouped by kind of meal. Choose one to open it." : "No favorites yet. On any recipe, choose Add to favorites. It will be waiting for you here."));
  for (const g of groups) {
    kids.push(h2(g.name + " (" + g.recipes.length + ")"));
    for (const r of g.recipes) { const b = btn(r.title + " - " + CATS[r.cat].name.replace(" recipes", "") + ", " + LEVELS[r.level], () => { listArgs = null; recipePage(r.id); fromFn = favPage; }, "You can remove it from favorites on its page"); kids.push(b); open.push(b); }
  }
  const back = btn("Back", () => homePage()); kids.push(back);
  page("favs", "My favorite recipes", kids, open[0] || back, () => homePage());
  say(count ? "My favorite recipes. You have " + count + ", in " + groups.map(g => g.name.toLowerCase() + " " + g.recipes.length).join(", ") + ". The first is " + groups[0].recipes[0].title + "." : "You have no favorites yet. On any recipe, choose Add to favorites, and it will be waiting for you here.", true);
}
function statsPage() { const lines = progressLines(save()), back = btn("Back", () => homePage()); page("stats", "My progress", [...lines.map(l => p_(l)), back], back, () => homePage()); say(lines.join(" "), true); }
function wordsPage() {
  const back = btn("Back", () => homePage());
  page("words", "Old cooking words", [p_("Old recipes use words and measures that are not common today."), el("dl", {}, OLD_WORDS.flatMap(w => [el("dt", { text: w[0] }), el("dd", { text: w[1] })])), back], null, () => homePage());
  say("Old cooking words. " + OLD_WORDS.slice(0, 3).map(w => w[0] + ": " + w[1]).join(" "), true);
}
function accountPage() {
  const s = save(), kids = []; let text;
  if (user) {
    text = "You are signed in as " + user + ". Your own recipes, favorites and progress save by themselves. " + s.family.length + " of your own recipes, " + s.favorites.length + " favorites.";
    kids.push(p_(text), btn("Save now", () => { persist(); play("saved"); say("Saved!", true); }), btn("Change my password", passwordPage), btn("Switch person", () => signInPage()), btn("Make a new profile", () => newPersonPage()));
  } else {
    text = "You are a guest, so your recipes and favorites are not saved yet. Make a profile to keep them.";
    kids.push(p_(text), btn("Make a profile and keep my recipes", () => newPersonPage(true)), btn("Sign in", () => signInPage()));
  }
  kids.push(btn("Back", () => homePage()));
  page("account", "Sign in and save progress", kids, kids[1], () => homePage());
  say("Sign in and save progress. " + text, true);
}
function passwordPage() {
  const u = P.users[user], [ol, old] = field("Old password", "op", "", "password"), [l1, p1] = field("New password (empty for none)", "np1", "", "password"), [l2, p2] = field("Type the new password again", "np2", "", "password");
  const go = async () => {
    if (u.salt && await hashPin(old.value, u.salt) !== u.hash) { play("wrong"); say("The old password is not right.", true); return; }
    if (p1.value !== p2.value) { play("wrong"); say("The two new passwords are not the same.", true); return; }
    u.salt = p1.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : ""; u.hash = u.salt ? await hashPin(p1.value, u.salt) : "";
    persist(); say(u.salt ? "Your new password is saved." : "Your password is removed.", true); accountPage();
  };
  page("password2", "Change my password", (u.salt ? [ol, old] : []).concat([l1, p1, l2, p2, btn("Change password", go), btn("Back", accountPage)]), u.salt ? old : p1, accountPage);
  say("Change your password. " + (u.salt ? "Type your old password first." : "Type a new password, twice."), true);
}
function settingsPage() {
  const keep = () => { persist(); applyLooks(); };
  const check = (label, key) => { const id = "s_" + key, c = el("input", { type: "checkbox", id: id }); c.checked = !!S[key]; c.addEventListener("change", () => { S[key] = c.checked; keep(); play("click"); }); return el("label", { for: id }, [c, document.createTextNode(" " + label)]); };
  const range = (label, key, lo, hi, st) => { const id = "s_" + key, r = el("input", { type: "range", id: id, min: String(lo), max: String(hi), step: String(st) }); r.value = S[key]; r.addEventListener("change", () => { S[key] = parseFloat(r.value); keep(); }); return el("label", { for: id }, [document.createTextNode(label + " "), r]); };
  const first = check("Voice (the app reads to you)", "speech");
  page("settings", "Settings", [first, check("Read the recipe's description when it opens", "autoRead"), range("Voice speed", "rate", 0.5, 2, 0.1), check("Sound effects", "sounds"), range("Effects volume", "effectsVolume", 0, 100, 5),
    check("Large text", "big"), check("High contrast", "contrast"), p_(user ? "Settings are saved for " + user + "." : "You are a guest: settings are not saved."), btn("Back", () => homePage())], first.querySelector("input"), () => homePage());
  say("Settings. Voice, sounds and text size.", true);
}
function helpPage(back) {
  const b = btn("Back", back);
  page("help", "Help", [...HELP_TEXT.split("\n\n").map(t => el("p", { cls: "pagetext", text: t })), b], null, back);
  say("Help. " + HELP_TEXT.split("\n\n").slice(1, 3).join(" "), true);
}

// ---- Keys (Windows, or a keyboard on a phone or tablet) ------------------------------------------------------
document.addEventListener("keydown", e => {
  wakeUp();
  if (e.key === "Escape") { hush(); if (backFn) { e.preventDefault(); backFn(); } return; }
  if (e.key === "F1") { e.preventDefault(); if (pageId !== "help") helpPage(signedIn ? () => homePage() : () => signInPage()); return; }
  if (e.key === "F2") { e.preventDefault(); S.speech = !S.speech; persist(); if (!S.speech) hush(); $("status").textContent = S.speech ? "Voice on." : "Voice off."; if (S.speech) say("Voice on.", true); return; }
  if (e.key === "F3") { e.preventDefault(); S.sounds = !S.sounds; persist(); say(S.sounds ? "Sound effects on." : "Sound effects off.", true); return; }
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName) || e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const run = f => { e.preventDefault(); f(); };
  if (k === "v" && signedIn && pageId !== "favs" && pageId !== "edit") return run(favPage);
  if (pageId === "home") {
    const c = CAT_IDS.find(x => CATS[x].key === k); if (c) return run(() => sectionPage(c));
    const m = { a: () => editPage(null), s: () => searchPage(), t: () => timerPage(0), w: wordsPage, p: statsPage }; if (m[k]) return run(m[k]);
  }
  if (pageId === "section" && k === "a" && USER_CATS.indexOf(curCat) >= 0) return run(() => editPage(null, curCat));
  if (pageId === "recipe" && rec) {
    const r = rec, m = { c: () => cookPage(0), f: toggleFavorite, r: () => say(recipeSpeech(r), true), i: () => say(ingText(r), true), o: toggleOne, n: () => say(nutritionLines(r).join(" "), true), d: cookedIt, y: copyRecipe,
      e: () => { if (USER_CATS.indexOf(r.cat) >= 0) editPage(r); } };
    if (m[k]) return run(m[k]);
  }
  if (pageId === "cook" && rec) {
    const onBtn = document.activeElement && document.activeElement.tagName === "BUTTON";
    const m = { ArrowRight: () => moveStep(1), n: () => moveStep(1), ArrowLeft: () => moveStep(-1), p: () => moveStep(-1), r: () => say(stepSpeech(rec, step), true), i: () => say(ingText(rec), true), d: doneCooking,
      t: () => { const m2 = stepMinutes(rec.steps[step]); if (m2) startTimer(m2); else timerPage(0); } };
    if (k === " " && !onBtn) return run(() => say(stepSpeech(rec, step), true));
    if (k === "Enter" && !onBtn) return run(() => step === rec.steps.length - 1 ? doneCooking() : moveStep(1));
    if (m[k]) return run(m[k]);
  }
});
let firstTouch = true;
function wakeUp() { audio(); if (firstTouch) { firstTouch = false; play("hello"); if (!native && pageId === "signin" && lastText) say(lastText, true); } }
document.addEventListener("pointerdown", wakeUp, { once: true });
window.appBack = () => { if (backFn) { hush(); backFn(); return true; } return false; };
window.appPause = () => { persist(); };

applyLooks();
signInPage(true);
