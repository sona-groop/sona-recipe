// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests the phone, Windows and web app on a hidden display: electron tests/web_smoke.js
// (RECIPE_URL: test the page from a web address). Speech is a list; sound is muted.
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path");
app.commandLine.appendSwitch("mute-audio");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "recipe-")));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 420, height: 860, show: false });
  const errors = [];
  win.webContents.on("console-message", (e, level, message) => { const m = e.message || message, l = e.level !== undefined ? e.level : level; if (l === "error" || l === 3 || l === "warning" || l === 2) errors.push(m); });
  let out;
  try {
    if (process.env.RECIPE_URL) await win.loadURL(process.env.RECIPE_URL); else await win.loadFile(path.join(__dirname, "..", "www", "index.html"));
    out = await win.webContents.executeJavaScript(`(async () => {
      const tick = ms => new Promise(r => setTimeout(r, ms));
      const btns = () => [...document.querySelectorAll("#main button")];
      const go = t => { const b = btns().find(b => b.textContent === t) || btns().find(b => b.textContent.startsWith(t)); if (!b) throw new Error("no button " + t + " on " + document.title); b.click(); };
      const ok = (c, m) => { if (!c) throw new Error(m); };
      const said = []; window.speechSynthesis.speak = u => said.push(u.text); window.speechSynthesis.cancel = () => {};
      const key = k => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
      const saved = () => JSON.parse(localStorage.getItem("sonarecipe"));
      go("New person"); const ins = document.querySelectorAll("#main input"); ins[0].value = "Sam"; ins[1].value = ins[2].value = "pw1"; go("Make my profile"); await tick(300);
      ok(document.title.startsWith("Sam's Always Delicious With Sona"), "signed in: " + document.title);
      go("Sign out"); go("Sam"); document.querySelector("#main input").value = "nope"; go("Sign in"); await tick(200); ok(document.title.startsWith("Password"), "wrong password refused");
      document.querySelector("#main input").value = "pw1"; go("Sign in"); await tick(200);
      // Sections, kinds of meals and difficulty
      key("2"); ok(document.title.startsWith("Classic recipes"), "classic section");
      for (const t of ["Chicken and turkey", "Fish and seafood", "Beef", "Pork", "Vegetables"]) ok(btns().some(b => b.textContent.startsWith(t)), "classic has " + t);
      go("Pork ("); ok(document.title.startsWith("Pork"), "pork list");
      go("Easy ("); ok(document.querySelector("[aria-pressed=true]").textContent.startsWith("Easy"), "easy filter");
      const first = btns().find(b => / - Easy/.test(b.textContent)); ok(first, "an easy pork recipe"); first.click();
      ok(document.querySelector(".card") && document.body.textContent.includes("Nutrition facts"), "recipe page with nutrition");
      key("f"); ok(saved().users.Sam.save.favorites.length === 1, "favorite with the F key");
      go("Remove from favorites"); ok(saved().users.Sam.save.favorites.length === 0, "favorite button removes");
      go("Add to favorites"); ok(saved().users.Sam.save.favorites.length === 1, "favorite button adds");
      key("c"); ok(document.title.startsWith("Cooking:"), "cook step by step");
      const steps = document.body.textContent.match(/Step 1 of (\\d+)/); ok(steps, "step text");
      for (let i = 1; i < +steps[1]; i++) key("ArrowRight");
      go("Done cooking"); ok(Object.keys(saved().users.Sam.save.cooked).length === 1, "cooked");
      key("Escape"); key("Escape"); key("Escape");
      // A new recipe with published nutrition facts
      key("3"); go("Chicken and turkey"); btns().find(b => / - (Easy|Medium|Hard)/.test(b.textContent)).click();
      ok(/per serving/.test(document.body.textContent) && /Calories/.test(document.body.textContent), "new recipe nutrition facts");
      key("Escape"); key("Escape"); key("Escape");
      // Home remedies and drinks
      key("6"); ok(document.title.startsWith("Home remedies") && document.body.textContent.includes("not a substitute for a doctor"), "remedies section with its note");
      for (const t of ["Stomach bugs", "Nausea", "Headaches", "Colds"]) ok(btns().some(b => b.textContent.startsWith(t)), "remedies for " + t);
      go("Headaches"); btns().find(b => / - (Easy|Medium|Hard)/.test(b.textContent)).click();
      ok(document.querySelector(".safety") && document.body.textContent.includes("Get medical help"), "remedy shows safety and when to get help");
      ok(btns().some(b => b.textContent === "Make it step by step"), "make it step by step");
      key("Escape"); key("Escape"); key("Escape");
      key("7"); ok(document.title.startsWith("Drinks and beverages"), "drinks section");
      for (const t of ["Smoothies", "Teas", "Coffee", "Lemonades", "Punches", "Mixed drinks with alcohol", "Infused waters"]) ok(btns().some(b => b.textContent.startsWith(t)), "drinks: " + t);
      go("Mixed drinks with alcohol"); ok(document.title.startsWith("Mixed drinks with alcohol"), "liquor page: " + document.title);
      for (const t of ["All mixed drinks", "Jack Daniel's", "Evan Williams", "Bacardi", "Smirnoff", "Tanqueray", "Jose Cuervo", "Beer"]) ok(btns().some(b => b.textContent.startsWith(t)), "liquor list: " + t);
      go("Jack Daniel's"); ok(document.title.startsWith("Jack Daniel's and other Tennessee whiskey"), "Jack Daniel's list: " + document.title);
      ok(btns().some(b => b.textContent.startsWith("Whiskey Sour")) && !btns().some(b => b.textContent.startsWith("Mojito")), "Jack Daniel's has whiskey drinks only");
      go("Easy ("); ok(document.title.startsWith("Jack Daniel's") && document.querySelector("[aria-pressed=true]").textContent.startsWith("Easy"), "difficulty keeps the liquor");
      key("Escape"); ok(document.title.startsWith("Mixed drinks with alcohol"), "Escape goes back to the liquors");
      go("Bacardi"); go("Mojito"); ok(document.title.startsWith("Mojito"), "a rum drink opens");
      key("Escape"); ok(document.title.startsWith("Bacardi and other rum"), "back from a drink goes to its liquor list");
      key("Escape"); key("Escape"); ok(document.title.startsWith("Drinks and beverages"), "back to drinks");
      go("Mixed drinks with alcohol"); go("Jose Cuervo"); btns().find(b => b.textContent.startsWith("Margarita")).click();
      ok(document.body.textContent.includes("21 and over") && document.querySelector(".safety"), "alcohol drink is marked 21 and over");
      key("f"); key("Escape"); key("Escape"); key("Escape"); key("Escape");
      // Meals for one, and making any recipe for one person
      key("8"); ok(document.title.startsWith("Meals for one"), "meals for one section");
      for (const k of ["Chicken and turkey", "Fish and seafood", "Beef", "Pork"]) ok(btns().some(b => b.textContent.startsWith(k)), "meals for one: " + k);
      key("Escape"); key("3"); go("Beef"); btns().find(b => b.textContent.startsWith("Italian Meatloaf")).click();
      go("Make it for one person"); ok(document.body.textContent.includes("Ingredients for one person") && document.body.textContent.includes("4 ounces lean ground beef") === false && document.body.textContent.includes("ounces lean ground beef"), "meatloaf amounts for one");
      key("c"); key("Escape"); ok(document.body.textContent.includes("Ingredients for one person"), "for one stays on after cooking");
      key("o"); ok(!document.body.textContent.includes("Ingredients for one person"), "O shows the whole recipe again");
      key("Escape"); key("Escape"); key("Escape");
      // Lighter, diabetes-friendly, desserts, breads and pastries
      key("9"); ok(document.title.startsWith("Lighter recipes for weight loss") && document.body.textContent.includes("not medical advice"), "lighter recipes section");
      key("Escape"); key("0"); ok(document.title.startsWith("Diabetes-friendly recipes") && document.body.textContent.includes("not medical advice"), "diabetes-friendly section");
      key("Escape"); key("d"); ok(document.title.startsWith("Desserts") && btns().some(b => b.textContent.startsWith("Cakes and cupcakes")), "desserts section");
      key("Escape"); key("b"); ok(document.title.startsWith("Breads and pastries") && btns().some(b => b.textContent.startsWith("Yeast breads")), "breads section");
      go("Pastries, doughnuts and crusts"); ok(btns().some(b => b.textContent.startsWith("Cream Puffs")), "cream puffs in pastries");
      key("Escape"); key("Escape");
      ok(document.title.startsWith("Sam's Always Delicious With Sona") && btns().some(b => b.textContent.startsWith("D. Desserts")) && btns().some(b => b.textContent.startsWith("0. Diabetes")), "home shows keys D and 0");
      // Add my own recipe
      key("a"); ok(document.title === "Add a recipe - Always Delicious With Sona", "add page");
      document.getElementById("e_title").value = "Aunt May's Chili"; document.getElementById("e_cat").value = "mine"; document.getElementById("e_level").value = "medium";
      document.getElementById("e_ing").value = "1 pound ground beef\\n1 onion\\n2 cups beans"; document.getElementById("e_steps").value = "Brown the beef.\\nAdd the rest.\\nSimmer 30 minutes.";
      go("Save the recipe"); ok(document.title.startsWith("Aunt May's Chili"), "saved recipe page");
      const mine = saved().users.Sam.save.family; ok(mine.length === 1 && mine[0].cat === "mine", "saved in my recipes");
      ok(/Estimated nutrition/.test(document.body.textContent), "my recipe nutrition estimate");
      go("Edit this recipe"); document.getElementById("e_title").value = "Aunt May's Best Chili"; go("Save the recipe"); ok(saved().users.Sam.save.family[0].title === "Aunt May's Best Chili", "edit");
      key("Escape"); key("Escape"); key("5"); ok(document.title.startsWith("My recipes") && document.body.textContent.includes("Soups and stews"), "my recipes sorted as a soup");
      key("Escape"); key("s"); document.getElementById("q").value = "apple pie"; go("Search"); ok(/recipes found/.test(document.body.textContent), "search");
      key("Escape"); key("v"); ok(document.title.startsWith("My favorite recipes") && document.querySelector("#main h2") && btns().length >= 2, "favorites tab, grouped by kind"); ok(document.body.textContent.includes("Drinks ("), "drinks group in favorites");
      key("Escape"); ok(btns()[0].textContent.startsWith("My favorite recipes (2)"), "favorites is the first button on the home page");
      key("2"); key("v"); ok(document.title.startsWith("My favorite recipes"), "V opens favorites from any page");
      btns().find(b => / - Classic, /.test(b.textContent)).click(); ok(document.querySelector(".card"), "open a favorite");
      ok(btns().some(b => b.textContent.startsWith("My favorite recipes")), "favorites button on a recipe");
      key("Escape"); ok(document.title.startsWith("My favorite recipes"), "back from a favorite returns to favorites"); key("Escape");
      key("p"); ok(document.body.textContent.includes("Meals cooked in all: 1"), "progress");
      key("Escape"); key("w"); ok(document.body.textContent.includes("Gill"), "old cooking words");
      key("Escape"); key("t"); document.getElementById("mins").value = "1"; go("Start the timer"); ok(/Timer: 0 minutes 5\\d seconds|Timer: 1 minutes 0 seconds/.test(document.body.textContent), "timer runs");
      go("Stop the timer"); key("Escape");
      go("Sign in and save progress"); ok(document.body.textContent.includes("signed in as Sam"), "account");
      return "OK: sections, kinds, lighter, diabetes-friendly, desserts, breads, difficulty, remedies, drinks, meals for one, favorites, cooking, my recipes, nutrition, search, timer; " + said.length + " messages spoken";
    })()`);
  } catch (e) { out = "FAIL " + e.message; }
  console.log(out);
  if (errors.length) console.log("Console problems:\n" + errors.join("\n"));
  app.exit(out.startsWith("OK") && !errors.length ? 0 : 1);
});
