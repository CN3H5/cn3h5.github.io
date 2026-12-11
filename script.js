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

let groupsByCategory = groupFiles([]);
let librarySize = 0;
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
  const count = document.createElement("span");
  count.className = "course-file-count";
  count.textContent = entries.length === 1 ? "1 file" : entries.length + " files";
  summary.append(title, number, count);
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

// Partition the index once when it changes, not on each search, filter or sort.
function groupFiles(files) {
  const byCategory = new Map(categories.map(([category, defaults]) => [
    category,
    new Map(defaults.map(([name, code]) => [name, { code, entries: [] }])),
  ]));

  for (const file of files) {
    const groups = byCategory.get(file.category);
    let group = groups.get(file.name);
    if (!group) groups.set(file.name, (group = { code: file.code, entries: [] }));
    group.entries.push(file);
  }

  return byCategory;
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
    for (const [category] of column) {
      if (selected && category !== selected) continue;
      const groups = groupsByCategory.get(category);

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
    librarySize ? fileCount + (fileCount === 1 ? " file" : " files") : "";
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
  const files = paths.map(parseFile).filter(Boolean).sort((a, b) =>
    collator.compare(a.groupPath, b.groupPath) || collator.compare(a.filename, b.filename)
  );
  groupsByCategory = groupFiles(files);
  librarySize = files.length;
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
   One markdown file per song under Music/; each names its own cover from
   Music/Albums/. music.json lists those files and is generated by Jekyll. */

const SONGS_URL = "./music.json";
const MUSIC_PREFIX = "/Music/";
const SONG_COVER_FOLDER = "./Music/Albums/";
const SONG_FILE = /\.md$/iu;
const SONG_MEMORY = "song.lastShown";
// Phones keep the Introduction text only; keep in sync with the style.css rule.
const PHONE = "(max-width: 767px)";
const phone = matchMedia(PHONE);

let songs = null;
let lastSong = "";
let songRequest = 0;

// Session-scoped so a reload does not repeat the song that is already on screen.
function lastShownSong() {
  try {
    return sessionStorage.getItem(SONG_MEMORY) || "";
  } catch {
    return "";
  }
}

function rememberSong(path) {
  try {
    sessionStorage.setItem(SONG_MEMORY, path);
  } catch {
    // Private mode or file://: repeating is acceptable.
  }
}

// Every markdown file under Music/ is one song.
function songsFromPaths(paths) {
  return paths.filter(path =>
    typeof path === "string" && path.startsWith(MUSIC_PREFIX) && SONG_FILE.test(path)
  );
}

// A song file is plain text: "# 歌名", "歌手：…", "封面：BiHeart.webp",
// then "## 歌詞" and one line per lyric. A markdown image also works as cover.
function parseSong(text) {
  const clean = text.replace(/<!--[\s\S]*?-->/gu, "").replace(/\r\n?/gu, "\n");
  const title = clean.match(/^#\s+(.+?)\s*$/mu)?.[1] || "";
  const singer = clean.match(/^(?:歌手|演唱者?|singer|artist)\s*[：:]\s*(.+?)\s*$/imu)?.[1] || "";
  const cover = clean.match(/^(?:封面|專輯封面|专辑封面|cover|album[ \t]*art)[^\S\n]*[：:]([^\n]*)$/imu)?.[1]?.trim()
    || clean.match(/!\[[^\]]*\]\(([^)\s]+)/u)?.[1]
    || "";
  const block = clean.split(/^#{2,}\s*歌詞[^\n]*$/mu)[1] || "";
  const lyrics = block.split("\n").map(line => line.trim()).filter(Boolean).join("\n");
  return { title, singer, cover, lyrics };
}

function songCoverUrl(filename) {
  if (!filename || filename === "." || filename === ".." || /[/\\]/u.test(filename)) return null;
  return new URL(SONG_COVER_FOLDER + encodeURIComponent(filename), document.baseURI).href;
}

function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

// Decode a photo before it is attached anywhere: a decoded image paints in the
// same frame, so no cover frame is ever left waiting for its picture.
function decodeImage(url, timeout = 4000) {
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  const decoded = typeof image.decode === "function" ? image.decode() : new Promise((resolve, reject) => {
    image.addEventListener("load", resolve, { once: true });
    image.addEventListener("error", reject, { once: true });
  });
  return Promise.race([
    decoded.then(() => image),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error("Image did not decode in time")), timeout);
    }),
  ]);
}

// A missing cover should not leave a broken image behind.
el.songCover.addEventListener("error", () => {
  el.songCover.hidden = true;
});

async function showSong() {
  const request = ++songRequest;

  // Phone layout: no card, and no cover or markdown request either.
  if (phone.matches) {
    el.song.hidden = true;
    return;
  }

  try {
    songs ??= songsFromPaths(await (await fetch(SONGS_URL, { cache: "no-cache" })).json());
    if (!songs.length) return;

    // Never show the same song twice in a row when there is a choice.
    const previous = lastSong || lastShownSong();
    const pool = songs.length > 1 ? songs.filter(path => path !== previous) : songs;
    const path = pool[Math.floor(Math.random() * pool.length)];
    lastSong = path;
    rememberSong(path);

    const response = await fetch(encodePath(path), { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (request !== songRequest || phone.matches) return;

    const { title, singer, cover, lyrics } = parseSong(await response.text());

    // The card, frame included, waits for the cover to decode.
    let photo = null;
    const coverUrl = songCoverUrl(cover);
    if (coverUrl) {
      try {
        photo = await decodeImage(coverUrl);
      } catch {
        photo = null;
      }
      if (request !== songRequest || phone.matches) return;
    }

    el.songCover.hidden = !photo;
    if (photo) {
      el.songCover.src = photo.src;
      el.songCover.alt = title ? `${title} 專輯封面` : "專輯封面";
    }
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

// Re-evaluate when the viewport crosses the phone breakpoint (rotate, resize).
phone.addEventListener("change", () => {
  if (viewFromLocation() === "introduction") showSong();
});

/* ---- Updates ---- */

let updatesRequested = false;
const updatesStatus = $("#updates-status");
const updatesList = $("#updates-list");
const updatesDemo = $("#updates-demo");
// The journal uses Beijing time even when a reader opens it in another zone.
const updateDateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Shanghai",
  year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function updateTime(entry) {
  const time = document.createElement("time");
  time.className = "update-date";
  time.dateTime = entry.date;
  const parts = Object.fromEntries(updateDateFormat.formatToParts(entry.when).map(({ type, value }) => [type, value]));
  time.textContent = parts.year + "." + parts.month + "." + parts.day + " " + parts.weekday + " " + parts.hour + ":" + parts.minute;
  return time;
}

function updateRow(entry, index, pinned) {
  const row = document.createElement("li");
  const tile = document.createElement("div");
  tile.className = "update-photo";
  if (typeof entry.image === "string" && entry.image.trim()) {
    try {
      const url = new URL(entry.image, document.baseURI);
      if (url.origin === location.origin) {
        const image = document.createElement("img");
        image.alt = typeof entry.alt === "string" ? entry.alt : "";
        image.width = image.height = 112;
        image.decoding = "async";
        if (index > 1) image.loading = "lazy";
        image.addEventListener("error", () => { image.hidden = true; }, { once: true });
        image.src = url.href;
        tile.append(image);
      }
    } catch {
      // Keep the reserved thumbnail area and the readable text if an image path is invalid.
    }
  }

  const copy = document.createElement("div");
  const meta = document.createElement("div");
  meta.className = "update-meta";
  meta.append(updateTime(entry));
  if (entry.id === pinned) {
    const pin = document.createElement("span");
    pin.className = "update-pin";
    pin.textContent = "置顶";
    meta.append(pin);
  }
  const text = document.createElement("p");
  text.className = "update-text";
  text.textContent = entry.text;
  copy.append(meta, text);
  row.append(tile, copy);
  return row;
}

function renderUpdates(data) {
  if (!Array.isArray(data?.entries)) throw new Error("Invalid updates index");
  const seen = new Set();
  const entries = [];
  for (const entry of data.entries) {
    if (typeof entry?.id !== "string" || !entry.id.trim() || seen.has(entry.id) ||
        typeof entry.text !== "string" || !entry.text.trim() ||
        typeof entry.date !== "string" || !/(?:Z|[+-]\d{2}:\d{2})$/u.test(entry.date)) continue;
    const when = Date.parse(entry.date);
    if (!Number.isFinite(when)) continue;
    seen.add(entry.id);
    entries.push({ ...entry, when });
  }
  const pinned = typeof data.pinned === "string" ? data.pinned : null;
  entries.sort((a, b) => Number(b.id === pinned) - Number(a.id === pinned) || b.when - a.when);
  updatesList.replaceChildren(...entries.map((entry, index) => updateRow(entry, index, pinned)));
  updatesDemo.hidden = data.preview !== true;
  updatesStatus.hidden = entries.length > 0;
  updatesStatus.textContent = entries.length ? "" : "No updates yet.";
}

function parseDailyDate(value) {
  const friendly = /^(\d{4})[-.](\d{2})[-.](\d{2})(?:\s+[a-z]{3})?\s+(\d{2}):(\d{2})(?::(\d{2}))?$/iu.exec(value ?? "");
  if (friendly) {
    const [, year, month, day, hour, minute, second = "00"] = friendly;
    const date = year + "-" + month + "-" + day + "T" + hour + ":" + minute + ":" + second;
    // Reject rolled-over dates rather than silently publishing on the wrong day.
    const utc = new Date(date + "Z");
    return Number.isFinite(utc.valueOf()) && utc.toISOString().slice(0, 19) === date ? date + "+08:00" : "";
  }
  const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/u;
  return iso.test(value ?? "") && Number.isFinite(Date.parse(value)) ? value : "";
}

function parseDailyPost(source, url, id) {
  const clean = source.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n").trim();
  const breakAt = /\n[ \t]*\n/u.exec(clean);
  if (!breakAt) return null;
  const meta = new Map();
  for (const line of clean.slice(0, breakAt.index).split("\n")) {
    const field = /^([^\s:：]+)\s*[:：]\s*(.+)$/u.exec(line);
    if (field) meta.set(field[1], field[2].trim());
  }
  const text = clean.slice(breakAt.index + breakAt[0].length).trim();
  const date = parseDailyDate(meta.get("时间") ?? meta.get("時間"));
  const address = meta.get("图片") ?? meta.get("圖片");
  if (!text || !date || !address) return null;

  let image;
  try {
    image = new URL(address, url);
  } catch {
    return null;
  }
  // The image belongs beside this post, not on an external host or elsewhere in the site.
  const folder = new URL(".", url);
  if (image.origin !== folder.origin || !image.pathname.startsWith(folder.pathname) ||
      image.pathname === folder.pathname) return null;
  const alt = meta.get("图片说明") ?? meta.get("圖片說明") ?? "";
  const requestedPin = /^(?:是|yes|true)$/iu.test(meta.get("置顶") ?? meta.get("置頂") ?? "");
  return { id, date, image: image.href, alt, text, requestedPin };
}

async function loadDailyPosts(data) {
  if (!Array.isArray(data?.posts)) throw new Error("Invalid Daily index");
  const paths = [...new Set(data.posts)].filter(path =>
    typeof path === "string" && /^\/Daily\/[^._/][^/]*\/post\.md$/u.test(path));
  const results = await Promise.allSettled(paths.map(async path => {
    const post = new URL("." + encodePath(path), document.baseURI);
    const response = await fetch(post, { cache: "no-cache" });
    if (!response.ok) throw new Error("Daily entry unavailable");
    return parseDailyPost(await response.text(), post, path);
  }));
  const entries = results.filter(result => result.status === "fulfilled" && result.value).map(result => result.value);
  if (paths.length && !entries.length) throw new Error("No readable Daily entries");
  const pinned = entries.filter(entry => entry.requestedPin).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0]?.id ?? null;
  return { pinned, entries };
}

async function loadUpdates() {
  updatesRequested = true;
  updatesStatus.hidden = false;
  updatesStatus.textContent = "Loading updates…";
  try {
    const response = await fetch("./updates.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Updates could not be loaded");
    const data = await response.json();
    renderUpdates(data.preview === true ? data : await loadDailyPosts(data));
  } catch {
    updatesRequested = false;
    updatesStatus.textContent = "Couldn’t load updates. Refresh to try again.";
  }
}

const views = {
  introduction: { section: el.introduction, title: "Introduction" },
  "study-files": { section: el.library, title: "Study Files" },
  updates: { section: el.updates, title: "Updates" },
};
const navLinks = new Map([...el.nav.querySelectorAll("a[data-view]")].map(link => [link.dataset.view, link]));
let currentView = "";

function viewFromLocation() {
  const requested = new URLSearchParams(location.search).get("view");
  if (requested && Object.hasOwn(views, requested)) return requested;
  if (!requested && location.hash === "#study-files") return "study-files";
  return "introduction";
}

function showView({ focus = false } = {}) {
  const view = viewFromLocation();
  for (const [name, item] of Object.entries(views)) item.section.hidden = name !== view;
  for (const link of navLinks.values()) link.removeAttribute("aria-current");
  navLinks.get(view)?.setAttribute("aria-current", "page");
  document.title = `${views[view].title} · Xingjian Jiang`;

  currentView = view;
  // Content is already visible; only this optional data arrives asynchronously.
  if (view === "introduction") void showSong();
  if (view === "study-files" && !libraryRequested) {
    libraryRequested = true;
    void loadLibrary();
  }

  if (view === "updates" && !updatesRequested) void loadUpdates();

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
