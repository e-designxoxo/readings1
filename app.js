/**
 * Fiche de lectures — V4
 * Presentation, filters, progress persistence and the existing V1 backup format.
 * Educational content is maintained separately in data.js.
 * No framework, external network requests or runtime package dependencies.
 */
"use strict";

(() => {
  const { domains, priorities, books, weeks, tips, controversies, sources } = READING_DATA;

  // Public storage contract: do not rename, or V3 users lose their local history.
  const STORAGE_KEY = "lect-dec26";
  const BACKUP_VERSION = 1;
  const MAX_IMPORT_BYTES = 64 * 1024;
  const CIRCUMFERENCE = 2 * Math.PI * 15;
  const bookIds = new Set(books.map(book => book.id));
  const domainColors = new Map(Object.values(domains).map(({ label, color }) => [label, color]));

  const $ = selector => document.querySelector(selector);
  const elements = {
    books: $("#books"),
    sources: $("#src"),
    bookCount: $("#bookCount"),
    sourceCount: $("#sourceCount"),
    progress: $("#pct"),
    arc: $("#arc"),
    storageStatus: $("#storageStatus"),
    syncMessage: $("#syncMsg"),
    backupField: $("#tCode"),
    fileInput: $("#fImp")
  };

  const filters = {
    priority: "",
    domain: "",
    sourceType: "",
    bookQuery: "",
    sourceQuery: ""
  };

  /* 01. Progress storage and backup validation ------------------------------ */

  function showStorageWarning() {
    elements.storageStatus.hidden = false;
    elements.storageStatus.textContent =
      "La sauvegarde locale est indisponible. Exportez votre progression avant de fermer la page.";
  }

  function loadProgress() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");

      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return new Set();
      }

      // Version 3 stored a map of stable E-identifiers to boolean values.
      return new Set(books.filter(book => raw[book.id] === true).map(book => book.id));
    } catch {
      showStorageWarning();
      return new Set();
    }
  }

  const completed = loadProgress();

  function saveProgress() {
    try {
      const snapshot = Object.fromEntries([...completed].map(id => [id, true]));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      elements.storageStatus.hidden = true;
      return true;
    } catch {
      showStorageWarning();
      return false;
    }
  }

  function updateProgress() {
    const total = books.length;
    const count = completed.size;
    elements.progress.textContent = count + " / " + total;
    elements.arc.style.strokeDasharray = String(CIRCUMFERENCE);
    elements.arc.style.strokeDashoffset = String(total ? CIRCUMFERENCE * (1 - count / total) : CIRCUMFERENCE);
  }

  function createBackup() {
    return JSON.stringify({
      v: BACKUP_VERSION,
      done: books.filter(book => completed.has(book.id)).map(book => book.id)
    });
  }

  function importBackup(text) {
    // Validate the entire input before modifying progress. Import is a union,
    // not a replacement, preserving the original cross-device merge semantics.
    if (typeof text !== "string" || text.length > MAX_IMPORT_BYTES) {
      throw new Error("Fichier trop volumineux.");
    }

    const backup = JSON.parse(text);
    if (!backup || (backup.v !== undefined && backup.v !== BACKUP_VERSION) ||
        !Array.isArray(backup.done) || !backup.done.every(id => typeof id === "string")) {
      throw new Error("Format de sauvegarde non reconnu.");
    }

    const before = completed.size;
    let unknown = 0;

    for (const id of new Set(backup.done)) {
      if (bookIds.has(id)) completed.add(id);
      else unknown += 1;
    }

    const persisted = saveProgress();
    renderBooks();
    updateProgress();
    setMessage(
      (completed.size - before) + " ouvrage(s) ajouté(s) à la progression." +
      (unknown ? " " + unknown + " identifiant(s) inconnu(s) ignoré(s)." : "") +
      (persisted ? "" : " Progression en mémoire uniquement : exportez-la.")
    );
  }

  /* 02. Safe, small DOM helpers ---------------------------------------------- */

  function make(tag, options = {}) {
    const node = document.createElement(tag);
    if (options.className) node.className = options.className;
    if (options.text !== undefined) node.textContent = options.text;
    if (options.color) node.style.setProperty("--c", options.color);
    return node;
  }

  function paragraph(label, text) {
    const node = make("p");
    node.append(make("b", { text: label }), document.createTextNode(text));
    return node;
  }

  function emptyMessage(container, text) {
    container.replaceChildren(make("p", { className: "empty-state", text }));
  }

  function normalized(value) {
    return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  function matchesQuery(haystack, query) {
    const terms = normalized(query).trim().split(/\s+/).filter(Boolean);
    return terms.every(term => haystack.includes(term));
  }

  // Precompute searchable strings once; typing never re-normalizes the catalog.
  const bookIndex = books.map(book => ({
    book,
    search: normalized([book.id, book.author, book.title, book.reading,
      domains[book.domain].label, priorities[book.priority].label].join(" "))
  }));

  const sourceIndex = sources.map(source => ({
    source,
    search: normalized([source.id, source.domain, source.type, source.author,
      source.title, source.date, source.related, source.usage].join(" "))
  }));

  /* 03. Filters ---------------------------------------------------------------
     Buttons are created once. Updating aria-pressed in place preserves keyboard
     focus, unlike rebuilding both filter groups after each selection. */

  function mountFilters(container, items, stateKey, onChange) {
    const buttons = new Map();

    function updatePressed() {
      for (const [value, button] of buttons) {
        button.setAttribute("aria-pressed", String(filters[stateKey] === value));
      }
    }

    for (const { value, label, color } of items) {
      const button = make("button", { className: "chip", text: label, color });
      button.type = "button";
      button.addEventListener("click", () => {
        filters[stateKey] = filters[stateKey] === value ? "" : value;
        updatePressed();
        onChange();
      });
      buttons.set(value, button);
      container.append(button);
    }

    updatePressed();
  }

  function mountFilterControls() {
    mountFilters($("#fp"), [
      { value: "", label: "Toutes" },
      ...Object.entries(priorities).map(([id, entry]) => ({
        value: id, label: entry.label, color: entry.color
      }))
    ], "priority", renderBooks);

    mountFilters($("#fd"), [
      { value: "", label: "Tous domaines" },
      ...Object.entries(domains).map(([id, entry]) => ({
        value: id, label: entry.label, color: entry.color
      }))
    ], "domain", renderBooks);

    const sourceTypes = [...new Set(sources.map(source => source.type))];
    mountFilters($("#fs"), [
      { value: "", label: "Toutes natures" },
      ...sourceTypes.map(type => ({ value: type, label: type }))
    ], "sourceType", renderSources);

    $("#bookSearch").addEventListener("input", event => {
      filters.bookQuery = event.target.value;
      renderBooks();
    });

    $("#sourceSearch").addEventListener("input", event => {
      filters.sourceQuery = event.target.value;
      renderSources();
    });
  }

  /* 04. Book rendering ------------------------------------------------------ */

  function createBookRow(book) {
    const row = make("label", {
      className: completed.has(book.id) ? "book done" : "book",
      color: domains[book.domain].color
    });

    const checkbox = make("input");
    checkbox.type = "checkbox";
    checkbox.checked = completed.has(book.id);
    checkbox.setAttribute("aria-label", "Ouvrage lu : " + book.title + " — " + book.author);

    const body = make("div");
    const reading = make("div", { className: "r book-reading" });
    const priority = make("span", { className: "p priority-tag", text: priorities[book.priority].label });
    priority.style.backgroundColor = priorities[book.priority].color;

    reading.append(priority, document.createTextNode(book.reading));
    body.append(
      make("div", { className: "t book-title", text: book.title }),
      make("div", { className: "a book-author", text: book.author + ", " + book.id }),
      reading
    );
    row.append(checkbox, body);

    // Updating one row does not destroy filters, scroll position or other rows.
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) completed.add(book.id);
      else completed.delete(book.id);
      saveProgress();
      row.classList.toggle("done", checkbox.checked);
      updateProgress();
    });

    return row;
  }

  function renderBooks() {
    const visible = bookIndex.filter(({ book, search }) =>
      (!filters.priority || String(book.priority) === filters.priority) &&
      (!filters.domain || book.domain === filters.domain) &&
      matchesQuery(search, filters.bookQuery)
    );

    elements.bookCount.textContent = visible.length + " / " + books.length + " ouvrages";

    if (!visible.length) {
      emptyMessage(elements.books, "Aucun ouvrage correspondant. Modifiez la recherche ou les filtres.");
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const { book } of visible) fragment.append(createBookRow(book));
    elements.books.replaceChildren(fragment);
  }

  /* 05. Sources, study plan and exercises ----------------------------------- */

  function createNote(entry, className) {
    const note = make("article", { className, color: entry.color });
    note.append(make("h3", { text: entry.title }), make("p", { text: entry.text }));
    return note;
  }

  function safeLink(url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.href;
    } catch {
      // Invalid source URLs are not rendered as actionable links.
    }
    return null;
  }

  function createSource(source) {
    const details = make("details", { color: domainColors.get(source.domain) || "var(--d-T)" });
    const metadata = paragraph(
      source.author + ", " + source.date + ". ",
      source.type + ". Liés : " + source.related + ". Accès : " + source.access + "."
    );

    details.append(
      make("summary", { text: source.title }),
      metadata,
      paragraph("Usage : ", source.usage),
      paragraph("Précaution : ", source.caution)
    );

    const href = safeLink(source.url);
    if (href) {
      const link = make("a", { text: "Ouvrir la source" });
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const line = make("p");
      line.append(link);
      details.append(line);
    }

    return details;
  }

  function renderSources() {
    const visible = sourceIndex.filter(({ source, search }) =>
      (!filters.sourceType || filters.sourceType === source.type) &&
      matchesQuery(search, filters.sourceQuery)
    );

    elements.sourceCount.textContent = visible.length + " / " + sources.length + " sources";

    if (!visible.length) {
      emptyMessage(elements.sources, "Aucune source correspondante. Modifiez la recherche ou le filtre.");
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const { source } of visible) fragment.append(createSource(source));
    elements.sources.replaceChildren(fragment);
  }

  function renderStudyNotes() {
    $("#weeks").replaceChildren(...weeks.map(entry => createNote(entry, "wk")));
    $("#tips").replaceChildren(...tips.map(entry => createNote(entry, "tip")));

    $("#cont").replaceChildren(...controversies.map(entry => {
      const details = make("details");
      details.append(
        make("summary", { text: entry.title }),
        paragraph(entry.authors + ". ", "Exercice : " + entry.exercise)
      );
      return details;
    }));
  }

  /* 06. Backup controls ----------------------------------------------------- */

  function setMessage(text) {
    elements.syncMessage.textContent = text;
  }

  function tryImport(text) {
    try {
      importBackup(text);
    } catch {
      setMessage("Code ou fichier non reconnu, ou trop volumineux : rien n’a été modifié.");
    }
  }

  function mountBackupControls() {
    $("#bCopy").addEventListener("click", async () => {
      const backup = createBackup();
      try {
        await navigator.clipboard.writeText(backup);
        setMessage("Code copié.");
      } catch {
        elements.backupField.value = backup;
        elements.backupField.focus();
        elements.backupField.select();
        setMessage("Copie automatique impossible : copiez le code sélectionné.");
      }
    });

    $("#bDl").addEventListener("click", () => {
      const url = URL.createObjectURL(new Blob([createBackup()], { type: "application/json" }));
      const link = make("a");
      link.href = url;
      link.download = "progression-lectures.json";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Fichier de progression préparé.");
    });

    $("#bFile").addEventListener("click", () => elements.fileInput.click());

    elements.fileInput.addEventListener("change", async () => {
      const file = elements.fileInput.files[0];
      if (!file) return;
      try {
        if (file.size > MAX_IMPORT_BYTES) throw new Error("Fichier trop volumineux.");
        tryImport(await file.text());
      } catch {
        setMessage("Impossible de lire ce fichier, ou fichier trop volumineux.");
      } finally {
        elements.fileInput.value = "";
      }
    });

    $("#bImp").addEventListener("click", () => tryImport(elements.backupField.value.trim()));
  }

  /* 07. Startup and PWA registration ---------------------------------------- */

  renderStudyNotes();
  mountFilterControls();
  mountBackupControls();
  renderBooks();
  renderSources();
  updateProgress();

  // Keep the app usable from file://. Service workers require a secure context
  // (HTTPS, or localhost for development). Register without blocking the UI.
  if ("serviceWorker" in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(error => {
      console.warn("Mode hors ligne indisponible :", error);
    });
  }
})();
