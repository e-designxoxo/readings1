const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { createHash } = require("node:crypto");

const src = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

// Minimal structural browser mock: exercises the application logic and event
// handlers, without claiming native rendering or real browser PWA validation.
class Node {
  constructor(tag = "") {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.handlers = {};
    this.className = "";
    this._text = "";
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.classList = {
      toggle: (name, enabled) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean));
        enabled ? set.add(name) : set.delete(name);
        this.className = [...set].join(" ");
      }
    };
  }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(node => node.textContent).join(""); }
  append(...nodes) {
    for (const node of nodes) {
      if (node.tag === "#fragment") this.append(...node.children);
      else this.children.push(node);
    }
  }
  replaceChildren(...nodes) { this.children = []; this._text = ""; this.append(...nodes); }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  removeAttribute(name) { delete this.attrs[name]; }
  getAttribute(name) { return this.attrs[name] ?? null; }
  contains(node) { return node === this || this.children.some(child => child.contains(node)); }
  addEventListener(name, fn) { this.handlers[name] = fn; }
  click() { return this.fire("click"); }
  fire(name) { return this.handlers[name]?.({ target: this, preventDefault() {} }); }
  scrollIntoView() { this.scrolled = true; }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  remove() { this.removed = true; }
}

const selectors = ["#books","#src","#bookCount","#sourceCount","#pct","#arc","#storageStatus","#syncMsg",
  "#tCode","#fImp","#fp","#fd","#fs","#bookSearch","#sourceSearch","#weeks","#tips","#cont",
  "#bCopy","#bDl","#bFile","#bImp","#fc","#navProgress","#dashboardBooks","#dashboardSources",
  "#resumeBook","#resumeLabel","#resumeTitle","#resumeAuthor","#studyNav","#main-content",".skip-link",
  "#bookPagination","#bookPrev","#bookNext","#bookPage",
  "#sourcePagination","#sourcePrev","#sourceNext","#sourcePage",
  "#controversyPagination","#controversyPrev","#controversyNext","#controversyPage","#controversyCount",
  "#accueil","#plan","#bibliotheque","#analyses","#methode","#droit","#controverses","#sauvegarde",
  "#themeChoice","#bookColumns","#bookFilters","#sourceFilters","#bookFilterBadge","#sourceFilterBadge",
  "#bookActiveFilters","#sourceActiveFilters","#bookReset","#sourceReset","#bookCloseFilters","#sourceCloseFilters",
  "#bookFilterSummary","#sourceFilterSummary"];

function setup(initial, shouldFailStorage = false, initialHash = "") {
  const elements = Object.fromEntries(selectors.map(selector => [selector, new Node(selector)]));
  const memory = new Map([["lect-dec26", initial]]);
  const routeNames = ["accueil","plan","bibliotheque","analyses","methode","droit","controverses","sauvegarde"];
  const list = (names, dataKey) => names.map(name => {
    const node = new Node(); node.dataset = { [dataKey]: name }; return node;
  });
  const views = list(routeNames,"view");
  const nav = list(["accueil","plan","bibliotheque","analyses","etude","sauvegarde"],"nav");
  const study = list(["methode","droit","controverses"],"study");
  const windowListeners = {};
  let hash = initialHash;
  const location = {
    protocol: "file:",
    get hash() { return hash; },
    set hash(value) {
      hash = value.startsWith("#") ? value : "#" + value;
      windowListeners.hashchange?.();
    }
  };
  const documentElement = new Node("html");
  const docListeners = {};
  const document = {
    documentElement,
    addEventListener(name, fn) { docListeners[name] = fn; },
    querySelector: selector => elements[selector],
    querySelectorAll: selector => ({
      "[data-view]": views, "[data-nav]": nav, "[data-study]": study,
      'meta[name="theme-color"]': []
    })[selector],
    createElement: tag => new Node(tag),
    createDocumentFragment: () => new Node("#fragment"),
    createTextNode: text => { const n = new Node("#text"); n.textContent = text; return n; },
    body: new Node("body")
  };
  let savedClipboard;
  const context = vm.createContext({
    document, navigator: { clipboard: { writeText: async value => { savedClipboard = value; } } },
    localStorage: {
      getItem: key => { if (shouldFailStorage) throw Error(); return memory.get(key); },
      setItem: (key, value) => { if (shouldFailStorage) throw Error(); memory.set(key, value); }
    },
    window: { isSecureContext: false, setTimeout, scrollTo() {},
      addEventListener(name, fn) { windowListeners[name] = fn; } },
    location, URL, Blob, console, setTimeout
  });
  vm.runInContext(src("data.js"), context);
  vm.runInContext(src("app.js"), context);
  return { elements, memory, clipboard: () => savedClipboard, location, views, nav, study, documentElement };
}

(async () => {
  const { elements: e, memory, clipboard, location, views, nav, study, documentElement } = setup(JSON.stringify({ E01: true, E02: false, FAKE: true }));
  const bookRows = () => e["#books"].children.filter(node => node.className.split(" ").includes("book"));
  const sourceRows = () => e["#src"].children.filter(node => node.className === "source-entry");
  assert.equal(bookRows().length, 8);
  assert.equal(sourceRows().length, 8);
  assert.equal(e["#books"].children[0].className, "domain-heading");
  assert.equal(e["#books"].children[0].textContent, "Fondements");
  assert.equal(e["#src"].children[0].textContent, "Guides Smith");
  assert.equal(e["#weeks"].children.length, 4);
  assert.equal(e["#tips"].children.length, 8);
  assert.equal(e["#cont"].children.length, 6);
  assert.equal(e["#pct"].textContent, "1 / 42");

  // Check a second item and ensure the V3 storage key/schema survives.
  const second = bookRows()[1].children[0];
  second.checked = true; second.fire("change");
  assert.equal(e["#pct"].textContent, "2 / 42");
  assert.deepEqual(JSON.parse(memory.get("lect-dec26")), { E01: true, E02: true });

  // Routes expose a single view, keep study tabs scoped, and remember pages.
  assert.deepEqual(views.filter(v => !v.hidden).map(v => v.dataset.view), ["accueil"]);
  location.hash = "#bibliotheque";
  assert.deepEqual(views.filter(v => !v.hidden).map(v => v.dataset.view), ["bibliotheque"]);
  assert.equal(nav.find(n => n.dataset.nav === "bibliotheque").attrs["aria-current"], "page");
  assert.equal(e["#bookPage"].textContent, "Page 1 / 6");
  e["#bookNext"].click();
  assert.equal(e["#bookPage"].textContent, "Page 2 / 6");
  assert.equal(e["#bookCount"].textContent, "9–16 sur 42 ouvrages");
  location.hash = "#controverses";
  assert.equal(e["#studyNav"].hidden, false);
  assert.equal(study.find(n => n.dataset.study === "controverses").attrs["aria-current"], "page");
  e["#controversyNext"].click();
  assert.equal(e["#controversyPage"].textContent, "Page 2 / 2");
  assert.equal(e["#cont"].children[0].children[0].children[0].textContent, "07");
  location.hash = "#bibliotheque";
  assert.equal(e["#studyNav"].hidden, true);
  assert.equal(e["#bookPage"].textContent, "Page 2 / 6");
  for (let i=0;i<4;i++) e["#bookNext"].click();
  assert.equal(bookRows().length, 2);
  assert.equal(e["#bookNext"].disabled, true);

  // Combined native filters reset pagination and search remains accent-insensitive.
  e["#fp"].value = "1"; e["#fp"].fire("change");
  assert.match(e["#bookPage"].textContent, /^Page 1 /);
  e["#fd"].value = "F"; e["#fd"].fire("change");
  e["#bookSearch"].value = "quesnay"; e["#bookSearch"].fire("input");
  assert.equal(bookRows().length, 1);
  assert.match(bookRows()[0].textContent, /Quesnay/);
  e["#bookSearch"].value = "aucun-résultat"; e["#bookSearch"].fire("input");
  assert.match(e["#bookCount"].textContent, /^0 /);
  assert.equal(e["#bookPagination"].hidden, true);

  // Completed-only filtering and the resume shortcut work across views.
  e["#fp"].value = ""; e["#fp"].fire("change");
  e["#fd"].value = ""; e["#fd"].fire("change");
  e["#bookSearch"].value = ""; e["#bookSearch"].fire("input");
  e["#fc"].value = "read"; e["#fc"].fire("change");
  assert.equal(bookRows().length, 2);
  location.hash = "#accueil";
  e["#resumeBook"].click();
  assert.equal(location.hash, "#bibliotheque");
  assert.equal(bookRows().length, 1);
  assert.equal(e["#fc"].value, "unread");
  assert.equal(e["#bookFilterBadge"].textContent, "1");
  assert.equal(e["#bookActiveFilters"].textContent, "À lire");
  e["#bookReset"].click();
  assert.equal(e["#bookFilterBadge"].hidden, true);
  e["#bookFilters"].open = true;
  e["#bookCloseFilters"].click();
  assert.equal(e["#bookFilters"].open, false);

  // The chosen theme is independent of the reading storage key.
  e["#themeChoice"].value = "dark"; e["#themeChoice"].fire("change");
  assert.equal(documentElement.attrs["data-theme"], "dark");
  assert.equal(memory.get("lect-dec26-theme"), "dark");
  e["#themeChoice"].value = "auto"; e["#themeChoice"].fire("change");
  assert.equal(documentElement.attrs["data-theme"], undefined);

  // Source pagination is independent; URL deep links select the requested view.
  assert.equal(e["#sourcePage"].textContent, "Page 1 / 4");
  for(let i=0;i<3;i++) e["#sourceNext"].click();
  assert.equal(sourceRows().length, 3);
  assert.equal(e["#sourceNext"].disabled, true);
  const deep = setup("{}", false, "#droit");
  assert.deepEqual(deep.views.filter(v => !v.hidden).map(v => v.dataset.view), ["droit"]);

  // The accent-independent source search recognizes a known French term.
  e["#sourceSearch"].value = "donnees"; e["#sourceSearch"].fire("input");
  assert.notEqual(e["#sourceCount"].textContent, "0 source");
  assert.match(e["#sourcePage"].textContent, /^Page 1 /);

  // Import is a set union, not replacement; invalid input is non-destructive.
  e["#tCode"].value = JSON.stringify({ v: 1, done: ["E01", "E03", "E03", "unknown"] });
  e["#bImp"].click();
  assert.equal(e["#pct"].textContent, "3 / 42");
  assert.match(e["#syncMsg"].textContent, /1 identifiant/);
  e["#tCode"].value = JSON.stringify({ v: 99, done: ["E04"] });
  e["#bImp"].click();
  assert.equal(e["#pct"].textContent, "3 / 42");
  assert.match(e["#syncMsg"].textContent, /rien n’a été modifié/);

  await e["#bCopy"].click();
  assert.deepEqual(JSON.parse(clipboard()), { v: 1, done: ["E01", "E02", "E03"] });
  assert.equal(setup("null").elements["#pct"].textContent, "0 / 42");

  const blocked = setup("{}", true).elements;
  assert.equal(blocked["#storageStatus"].hidden, false);
  blocked["#books"].children.find(node => node.className === "book").children[0].checked = true;
  blocked["#books"].children.find(node => node.className === "book").children[0].fire("change");
  assert.equal(blocked["#pct"].textContent, "1 / 42");
  assert.equal(blocked["#storageStatus"].hidden, false);

  // All extracted source data is exactly the original catalog, including IDs,
  // URLs, notes and the displayed editorial wording.
  const actualData = vm.runInNewContext(src("data.js") + "\nJSON.stringify(READING_DATA)");
  assert.equal(createHash("sha256").update(actualData).digest("hex"), "a0ca4ff2672221df5b76dfcca7ef590ea81a324fd366fae139bc2c4168e5fb3b");
  console.log("App tests passed: navigation, named groups, pagination, filters, theme, search, data preservation and backups.");
})().catch(err => { console.error(err); process.exitCode = 1; });
