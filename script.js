"use strict";

/*
 * Study library for a static site: no build step, no dependencies.
 *
 * File paths come from `study-files.json`, which GitHub Pages renders with
 * Jekyll; when the page is opened straight from disk the browser cannot read
 * that index, so the folder picker below supplies the same list and remembers
 * it in localStorage.
 */

const INDEX_URL = "./study-files.json";
const LIBRARY_DIRECTORIES = ["/studyfile/", "/study-files/"];
const EMPTY_COURSE = "No files available yet.";
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

const $ = selector => document.querySelector(selector);
const el = {
  main: $("#main"),
  nav: $("nav"),
  introduction: $("#introduction"),
  library: $("#study-files"),
  updates: $("#updates"),
  search: $("#search"),
  subject: $("#subject"),
  sort: $("#sort"),
  controls: $("#library-controls"),
  status: $("#library-status"),
  list: $("#file-list"),
  localSource: $("#local-source"),
  localText: $("#local-source-text"),
  pickFolder: $("#pick-folder"),
  folderInput: $("#folder-input"),
  song: $("#song"),
  songCover: $("#song-cover"),
  songTitle: $("#song-title"),
  songSinger: $("#song-singer"),
  songLyrics: $("#song-lyrics"),
};

// Each column stacks independently so opening a course only moves rows below it.
const columns = [
  [
    ["Math - Basic", [
      ["Math Analysis A1", "MATH1001"],
      ["Math Analysis A2", "MATH1002"],
      ["Math Analysis A3", "MATH1003"],
      ["Linear Algebra A1", "MATH1004"],
      ["Linear Algebra A2", "MATH1005"],
      ["Basic Geometry", "MATH2003"],
      ["Basic Algebra", "MATH2004"],
    ]],
    ["Math - Extension", [
      ["ODE", "001101"],
      ["PDE", "001122"],
    ]],
  ],
  [
    ["Physics", [
      ["Mechanics B", "PHYS1001B"],
      ["Thermal Physics B", "PHYS1002B"],
      ["Optics B", "PHYS1003B"],
      ["Electromagnetism B", "PHYS1004B"],
      ["Experiments", ""],
    ]],
    ["Others", []],
  ],
];

// Case, width and dash-insensitive key: "Math - Basic" and "Math-Basic" agree.
function key(value) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s*[-\u2013\u2014]\s*/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

// Free-text search keeps dashes but ignores width and case differences.
function searchKey(value) {
  return value.normalize("NFKC").toLowerCase();
}

const categories = columns.flat();
const courses = new Map();

for (const [category, entries] of categories) {
  for (const [name, code] of entries) {
    const course = { category, name, code };
    courses.set(key(name), course);
    if (code) courses.set(key(code), course);
  }
}

el.subject.append(...categories.map(([name]) => new Option(name, name)));

let files = [];
const expanded = new Set();
let libraryRequested = false;

function displayName(name) {
  return name.replace(/^\d+[ ._-]+(?=\S)/u, "").replace(/[_-]+/gu, " ").trim() || name;
}

// A path segment like "Basic Algebra (MATH2004)" names a course; anything else
// is a free-form group shown under its category.
function classify(folders) {
  for (const folder of folders) {
    const folderKey = key(folder);
    const code = folderKey.match(/\(([^()]+)\)$/u)?.[1];
    const course = courses.get(folderKey) || (code ? courses.get(code) : undefined);
    if (course) return course;
  }

  const [first = "", ...rest] = folders;
  const category = categories.find(([name]) => key(name) === key(first));
  if (category) return { category: category[0], name: rest.join(" / ") || "General", code: "" };
  return { category: "Others", name: folders.join(" / ") || "General", code: "" };
}

function parseFile(path) {
  if (typeof path !== "string") return null;
  const directory = LIBRARY_DIRECTORIES.find(prefix => path.startsWith(prefix));
  if (!directory) return null;

  const segments = path.slice(directory.length).split("/");
  if (segments.some(segment => !segment || segment.startsWith(".") || segment.includes("\\"))) return null;

  const filename = segments.pop();
  const extension = filename.match(/\.([a-z0-9]{1,10})$/iu);
  const file = {
    title: displayName(extension ? filename.slice(0, extension.index) : filename),
    filename,
    ...classify(segments),
    groupPath: segments.join("/"),
    type: extension ? extension[1].toUpperCase() : "File",
    url: `.${directory}${[...segments, filename].map(encodeURIComponent).join("/")}`,
  };
  // One lowercase haystack per file instead of re-joining fields on every keystroke.
  file.search = searchKey([file.category, file.name, file.code, file.title, file.filename, file.groupPath].join(" "));
  return file;
}

function fileRows(entries) {
  const rows = document.createElement("ul");

  for (const file of entries) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.className = "file-link";
    link.href = file.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.title = file.filename;

    const title = document.createElement("span");
    title.className = "file-title";
    title.textContent = file.title;
    const type = document.createElement("span");
    type.className = "file-type";
    type.textContent = file.type;
    const download = document.createElement("a");
    download.className = "file-download";
    download.href = file.url;
    download.download = file.filename;
    download.textContent = "↓";
    download.title = "Download " + file.filename;
    download.setAttribute("aria-label", download.title);

    link.append(title, type);
    item.append(link, download);
    rows.append(item);
  }

  return rows;
}

function courseRow(label, name, code, entries, open, auto) {
  const row = document.createElement("details");
  row.dataset.key = label;

  const summary = document.createElement("summary");
  const title = document.createElement("span");
  title.textContent = name;
  const number = document.createElement("span");
  number.className = "course-code";
  number.textContent = code;
  summary.append(title, number);
  row.append(summary);

  // Rows are built on first expand: a closed course costs one summary only.
  let built = false;
  const build = () => {
    if (built || !entries.length) return;
    built = true;
    row.append(fileRows(entries));
  };

  // Search results open automatically; that state is not remembered as intent.
  const autoOpened = auto && open;

  row.addEventListener("toggle", () => {
    if (!row.open) {
      expanded.delete(label);
      return;
    }
    if (!autoOpened) expanded.add(label);
    build();
  });

  row.open = open;
  if (open) build();

  if (!entries.length) {
    const message = document.createElement("p");
    message.textContent = EMPTY_COURSE;
    row.append(message);
  }

  return row;
}

function renderLibrary() {
  const query = el.search.value.trim();
  const terms = query ? searchKey(query).split(/\s+/u) : [];
  const matches = text => terms.every(term => text.includes(term));
  const byTitle = el.sort.value === "title";
  const selected = el.subject.value;
  const output = [];
  let fileCount = 0;

  for (const column of columns) {
    const stack = document.createElement("div");
    for (const [category, defaults] of column) {
      if (selected && category !== selected) continue;
      const groups = new Map(defaults.map(([name, code]) => [name, { code, entries: [] }]));
      for (const file of files) {
        if (file.category !== category) continue;
        let group = groups.get(file.name);
        if (!group) groups.set(file.name, (group = { code: file.code, entries: [] }));
        group.entries.push(file);
      }

      const section = document.createElement("section");
      section.className = "file-group";
      const heading = document.createElement("h2");
      heading.textContent = category;
      section.append(heading);

      for (const [name, { code, entries }] of groups) {
        const label = [category, name, code].join(" ");
        const matched = terms.length ? entries.filter(file => matches(file.search)) : entries;
        if (terms.length && !matches(searchKey(label)) && !matched.length) continue;
        const sorted = byTitle ? [...matched].sort((a, b) => collator.compare(a.title, b.title)) : matched;
        const open = terms.length ? sorted.length > 0 : expanded.has(label);
        const row = courseRow(label, name, code, sorted, open, terms.length > 0);
        section.append(row);
        fileCount += sorted.length;
      }

      if (!groups.size && (!terms.length || matches(searchKey(category)))) {
        const empty = document.createElement("p");
        empty.textContent = EMPTY_COURSE;
        section.append(empty);
      }
      if (section.childElementCount > 1) stack.append(section);
    }
    if (stack.childElementCount) output.push(stack);
  }

  el.list.replaceChildren(...output);
  el.status.textContent = !output.length ? "No matching courses or files." :
    files.length ? fileCount + (fileCount === 1 ? " file" : " files") : "";
}

// Search re-renders at most once per frame while the user types.
let frame = 0;
function scheduleRender() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    renderLibrary();
  });
}

function setFiles(paths) {
  files = paths.map(parseFile).filter(Boolean).sort((a, b) =>
    collator.compare(a.groupPath, b.groupPath) || collator.compare(a.filename, b.filename)
  );
  expanded.clear();
  el.controls.hidden = files.length === 0;
  renderLibrary();
  return files.length;
}

function showLocalSource(count = 0) {
  el.localSource.hidden = false;
  if (count) {
    el.localText.textContent = `Local preview: ${count} ${count === 1 ? "file" : "files"} loaded. Choose the folder again after adding or removing files.`;
    el.pickFolder.textContent = "Choose another folder";
    el.list.hidden = false;
    el.status.hidden = false;
    return;
  }

  const reason = location.protocol === "file:" ?
    "This page is open as a local file, so the browser blocks its file index." :
    "The study file index could not be read.";
  el.localText.textContent = `${reason} Choose the studyfile folder (or the project root) to list your files; the choice is remembered.`;
  el.pickFolder.textContent = "Choose studyfile folder";
  el.list.hidden = true;
  el.status.hidden = true;
  el.controls.hidden = true;
}

const storageKey = `studyfile.paths:${location.pathname.replace(/[^/]*$/u, "")}`;

function readLocalPaths() {
  try {
    const paths = JSON.parse(localStorage.getItem(storageKey) || "null");
    return Array.isArray(paths) ? paths.filter(path => typeof path === "string") : [];
  } catch {
    return [];
  }
}

function saveLocalPaths(paths) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(paths));
  } catch {
    // Browsing still works for this session when storage is unavailable.
  }
}

function localPath(relativePath) {
  const segments = relativePath.replace(/\\/gu, "/").split("/");
  const start = segments.findIndex(segment => /^(studyfile|study-files)$/iu.test(segment));
  return start < 0 ? null : "/" + segments.slice(start).join("/");
}

function loadLocalPaths() {
  const paths = readLocalPaths();
  if (!paths.length) {
    showLocalSource();
    return;
  }
  const count = setFiles(paths);
  showLocalSource(count);
}

async function loadLibrary() {
  el.status.hidden = false;
  el.status.textContent = "Loading files…";

  if (location.protocol === "file:") {
    loadLocalPaths();
    return;
  }

  try {
    // Revalidate so newly uploaded files appear without a hard refresh.
    const response = await fetch(INDEX_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const paths = await response.json();
    if (!Array.isArray(paths)) throw new Error("Invalid study file index");
    setFiles(paths);
  } catch {
    loadLocalPaths();
  }
}

el.search.addEventListener("input", scheduleRender);
el.subject.addEventListener("change", scheduleRender);
el.sort.addEventListener("change", scheduleRender);

el.pickFolder.addEventListener("click", () => el.folderInput.click());
el.folderInput.addEventListener("change", () => {
  const paths = [...el.folderInput.files]
    .map(file => localPath(file.webkitRelativePath || file.name))
    .filter(Boolean);
  el.folderInput.value = "";

  const unique = [...new Set(paths)];
  if (!unique.length) {
    showLocalSource();
    el.localText.textContent = "No studyfile or study-files folder was found there. Choose again.";
    return;
  }

  const count = setFiles(unique);
  if (!count) {
    showLocalSource();
    el.localText.textContent = "No files were found in that folder. Choose again.";
    return;
  }
  saveLocalPaths(unique);
  showLocalSource(count);
});

/* Random song card on the Introduction view.
   Music/<song>/ holds one cover image and one markdown file; music.json lists
   every file under Music/ and is generated by Jekyll on GitHub Pages. */

const SONGS_URL = "./music.json";
const MUSIC_PREFIX = "/Music/";
const COVER_FILE = /\.(?:avif|gif|jpe?g|png|webp)$/iu;
const LYRIC_FILE = /\.md$/iu;
const SONG_MEMORY = "song.lastShown";

let songs = null;
let lastSong = null;
let songRequest = 0;

// Session-scoped so a reload does not repeat the song that is already on screen.
function lastShownSong() {
  try {
    return sessionStorage.getItem(SONG_MEMORY) || "";
  } catch {
    return "";
  }
}

function rememberSong(folder) {
  try {
    sessionStorage.setItem(SONG_MEMORY, folder);
  } catch {
    // Private mode or file://: repeating is acceptable.
  }
}

// One song = one folder holding at least an image and a markdown file.
function songsFromPaths(paths) {
  const folders = new Map();

  for (const path of paths) {
    if (typeof path !== "string" || !path.startsWith(MUSIC_PREFIX)) continue;
    const segments = path.slice(MUSIC_PREFIX.length).split("/");
    if (segments.length !== 2) continue;
    const [folder, name] = segments;
    if (!folder || !name || name.startsWith(".")) continue;

    let entry = folders.get(folder);
    if (!entry) folders.set(folder, (entry = { folder, covers: [], lyrics: "" }));
    if (COVER_FILE.test(name)) entry.covers.push(path);
    else if (LYRIC_FILE.test(name)) entry.lyrics = path;
  }

  return [...folders.values()].filter(entry => entry.covers.length && entry.lyrics);
}

// song.md is plain text: "# 歌名", "歌手：…", then "## 歌詞" and one line per lyric.
function parseSong(text) {
  const clean = text.replace(/<!--[\s\S]*?-->/gu, "").replace(/\r\n?/gu, "\n");
  const title = clean.match(/^#\s+(.+?)\s*$/mu)?.[1] || "";
  const singer = clean.match(/^(?:歌手|演唱者?|singer|artist)\s*[：:]\s*(.+?)\s*$/imu)?.[1] || "";
  const block = clean.split(/^#{2,}\s*歌詞[^\n]*$/mu)[1] || "";
  const lyrics = block.split("\n").map(line => line.trim()).filter(Boolean).join("\n");
  return { title, singer, lyrics };
}

function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function showSong() {
  const request = ++songRequest;

  try {
    songs ??= songsFromPaths(await (await fetch(SONGS_URL, { cache: "no-cache" })).json());
    if (!songs.length) return;

    // Never show the same song twice in a row when there is a choice.
    const previous = lastSong?.folder || lastShownSong();
    const pool = songs.length > 1 ? songs.filter(song => song.folder !== previous) : songs;
    const song = pool[Math.floor(Math.random() * pool.length)];
    lastSong = song;
    rememberSong(song.folder);

    const cover = song.covers.find(path => /\/cover\.[^/]+$/iu.test(path)) || song.covers[0];
    const response = await fetch(encodePath(song.lyrics), { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (request !== songRequest) return;

    const { title, singer, lyrics } = parseSong(await response.text());
    el.songCover.src = encodePath(cover);
    el.songCover.alt = title ? `${title} 專輯封面` : "專輯封面";
    el.songTitle.textContent = title;
    el.songSinger.textContent = singer;
    el.songSinger.hidden = !singer;
    el.songLyrics.textContent = lyrics;
    el.songLyrics.hidden = !lyrics;
    el.song.hidden = false;
  } catch {
    // No index (opened from disk) or no songs yet: leave the card out.
    if (request === songRequest) el.song.hidden = true;
  }
}

const views = {
  introduction: { section: el.introduction, title: "Introduction" },
  "study-files": { section: el.library, title: "Study Files" },
  updates: { section: el.updates, title: "Updates" },
};const navLinks = new Map([...el.nav.querySelectorAll("a[data-view]")].map(link => [link.dataset.view, link]));
let currentView = "";

function viewFromLocation() {
  const requested = new URLSearchParams(location.search).get("view");
  if (requested && requested in views) return requested;
  if (!requested && location.hash === "#study-files") return "study-files";
  return "introduction";
}

function showView({ focus = false } = {}) {
  const view = viewFromLocation();
  for (const [name, item] of Object.entries(views)) item.section.hidden = name !== view;
  for (const link of navLinks.values()) link.removeAttribute("aria-current");
  navLinks.get(view)?.setAttribute("aria-current", "page");
  document.title = `${views[view].title} · Xingjian Jiang`;

  if (currentView !== view) {
    // Restart the enter animation: a section that was hidden never played it.
    const section = views[view].section;
    section.classList.remove("enter");
    void section.offsetWidth;
    section.classList.add("enter");
    currentView = view;
  }

  if (view === "introduction") showSong();

  if (view === "study-files" && !libraryRequested) {
    libraryRequested = true;
    loadLibrary();
  }
  if (focus) el.main.focus({ preventScroll: true });
}

el.nav.addEventListener("click", event => {
  const link = event.target.closest("a[data-view]");
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.dataset.view === currentView) return;
  history.pushState(null, "", link.href);
  showView({ focus: true });
  window.scrollTo(0, 0);
});

window.addEventListener("popstate", () => showView());
showView();
