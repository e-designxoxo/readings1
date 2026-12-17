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
  addEventListener(name, fn) { this.handlers[name] = fn; }
  click() { return this.fire("click"); }
  fire(name) { return this.handlers[name]?.({ target: this }); }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  remove() { this.removed = true; }
}

const selectors = ["#books","#src","#bookCount","#sourceCount","#pct","#arc","#storageStatus","#syncMsg",
  "#tCode","#fImp","#fp","#fd","#fs","#bookSearch","#sourceSearch","#weeks","#tips","#cont",
  "#bCopy","#bDl","#bFile","#bImp"];

function setup(initial, shouldFailStorage = false) {
  const elements = Object.fromEntries(selectors.map(selector => [selector, new Node(selector)]));
  const memory = new Map([["lect-dec26", initial]]);
  const document = {
    querySelector: selector => elements[selector],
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
    window: { isSecureContext: false, setTimeout },
    location: { protocol: "file:" }, URL, Blob, console, setTimeout
  });
  vm.runInContext(src("data.js"), context);
  vm.runInContext(src("app.js"), context);
  return { elements, memory, clipboard: () => savedClipboard };
}

(async () => {
  const { elements: e, memory, clipboard } = setup(JSON.stringify({ E01: true, E02: false, FAKE: true }));
  assert.equal(e["#books"].children.length, 42);
  assert.equal(e["#src"].children.length, 27);
  assert.equal(e["#weeks"].children.length, 4);
  assert.equal(e["#tips"].children.length, 8);
  assert.equal(e["#cont"].children.length, 12);
  assert.equal(e["#pct"].textContent, "1 / 42");

  // Check a second item and ensure the V3 storage key/schema survives.
  const second = e["#books"].children[1].children[0];
  second.checked = true; second.fire("change");
  assert.equal(e["#pct"].textContent, "2 / 42");
  assert.deepEqual(JSON.parse(memory.get("lect-dec26")), { E01: true, E02: true });

  // Preserve focused filter control identities and combine filters.
  const fundamental = e["#fp"].children[1];
  fundamental.click();
  assert.strictEqual(e["#fp"].children[1], fundamental);
  assert.equal(fundamental.attrs["aria-pressed"], "true");
  e["#fd"].children[1].click();
  assert.ok(e["#books"].children.length < 42);
  e["#bookSearch"].value = "quesnay"; e["#bookSearch"].fire("input");
  assert.equal(e["#books"].children.length, 1);
  assert.match(e["#books"].children[0].textContent, /Quesnay/);
  e["#bookSearch"].value = "aucun-résultat"; e["#bookSearch"].fire("input");
  assert.match(e["#bookCount"].textContent, /^0 /);

  // The accent-independent source search recognizes a known French term.
  e["#sourceSearch"].value = "donnees"; e["#sourceSearch"].fire("input");
  assert.notEqual(e["#sourceCount"].textContent, "0 / 27 sources");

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
  blocked["#books"].children[0].children[0].checked = true;
  blocked["#books"].children[0].children[0].fire("change");
  assert.equal(blocked["#pct"].textContent, "1 / 42");
  assert.equal(blocked["#storageStatus"].hidden, false);

  // All extracted source data is exactly the original catalog, including IDs,
  // URLs, notes and the displayed editorial wording.
  const actualData = vm.runInNewContext(src("data.js") + "\nJSON.stringify(READING_DATA)");
  assert.equal(createHash("sha256").update(actualData).digest("hex"), "a0ca4ff2672221df5b76dfcca7ef590ea81a324fd366fae139bc2c4168e5fb3b");
  console.log("App tests passed: content, progress, migration, filters, search, backup merge, error handling.");
})().catch(err => { console.error(err); process.exitCode = 1; });
