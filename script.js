"use strict";

const directories = ["/studyfile/", "/study-files/"];
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const search = document.querySelector("#search");
const subject = document.querySelector("#subject");
const sort = document.querySelector("#sort");
const controls = document.querySelector("#library-controls");
const status = document.querySelector("#library-status");
const list = document.querySelector("#file-list");
const localSource = document.querySelector("#local-source");
const localText = document.querySelector("#local-source-text");
const pickFolder = document.querySelector("#pick-folder");
const folderInput = document.querySelector("#folder-input");
const emptyMessage = "No files available yet.";
const localKey = `studyfile.paths:${location.pathname.replace(/[^/]*$/u, "")}`;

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

const categories = columns.flat();
const courses = new Map();
for (const [category, entries] of categories) {
  subject.add(new Option(category, category));
  for (const [name, code] of entries) {
    const course = { category, name, code };
    courses.set(name.toLowerCase(), course);
    if (code) courses.set(code.toLowerCase(), course);
  }
}

function classify(segments) {
  const folders = segments.map(segment => displayName(segment).replace(/\s+/gu, " "));
  for (const folder of folders) {
    const key = folder.toLowerCase();
    const code = key.match(/\(([^()]+)\)$/u)?.[1];
    const course = courses.get(key) || courses.get(code);
    if (course) return course;
  }

  const category = categories.find(([name]) =>
    name.toLowerCase().replace(" - ", " ") === folders[0]?.toLowerCase()
  );
  if (category) folders.shift();
  return { category: category?.[0] || "Others", name: folders.join(" / ") || "General", code: "" };
}

let files = [];

function displayName(name) {
  return name.replace(/^\d+[ ._-]+(?=\S)/u, "").replace(/[_-]+/gu, " ").trim() || name;
}

function parseFile(path) {
  if (typeof path !== "string") return null;
  const directory = directories.find(prefix => path.startsWith(prefix));
  if (!directory) return null;

  const segments = path.slice(directory.length).split("/");
  if (segments.some(segment => !segment || segment.startsWith(".") || segment.includes("\\"))) return null;

  const filename = segments.pop();
  const extension = filename.match(/\.([a-z0-9]{1,10})$/iu);
  return {
    title: displayName(extension ? filename.slice(0, extension.index) : filename),
    filename,
    ...classify(segments),
    groupPath: segments.join("/"),
    type: extension ? extension[1].toUpperCase() : "File",
    url: `.${directory}${[...segments, filename].map(encodeURIComponent).join("/")}`,
  };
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

function courseRow(name, code, entries, expanded) {
  const row = document.createElement("details");
  const summary = document.createElement("summary");
  const title = document.createElement("span");
  title.textContent = name;
  const number = document.createElement("span");
  number.className = "course-code";
  number.textContent = code;
  summary.append(title, number);
  row.append(summary);
  row.open = expanded;

  if (entries.length) {
    if (sort.value === "title") entries.sort((a, b) => collator.compare(a.title, b.title));
    row.append(fileRows(entries));
  } else {
    const message = document.createElement("p");
    message.textContent = emptyMessage;
    row.append(message);
  }
  return row;
}

function renderLibrary() {
  const query = search.value.trim().toLowerCase();
  const terms = query.split(/\s+/u);
  const matches = text => terms.every(term => text.toLowerCase().includes(term));
  const openRows = new Set([...list.querySelectorAll("details[open]")].map(row => row.dataset.key));
  const output = [];
  let fileCount = 0;

  for (const column of columns) {
    const stack = document.createElement("div");
    for (const [category, defaults] of column) {
      if (subject.value && category !== subject.value) continue;
      const groups = new Map(defaults.map(([name, code]) => [name, { code, entries: [] }]));
      for (const file of files) {
        if (file.category !== category) continue;
        if (!groups.has(file.name)) groups.set(file.name, { code: file.code, entries: [] });
        groups.get(file.name).entries.push(file);
      }

      const section = document.createElement("section");
      section.className = "file-group";
      const heading = document.createElement("h2");
      heading.textContent = category;
      section.append(heading);
      for (const [name, { code, entries }] of groups) {
        const label = [category, name, code].join(" ");
        const results = entries.filter(file => matches([label, file.title, file.filename, file.groupPath].join(" ")));
        if (!matches(label) && !results.length) continue;
        const row = courseRow(name, code, results, query ? results.length > 0 : openRows.has(label));
        row.dataset.key = label;
        section.append(row);
        fileCount += results.length;
      }
      if (!groups.size && matches(category)) {
        const empty = document.createElement("p");
        empty.textContent = emptyMessage;
        section.append(empty);
      }
      if (section.childElementCount > 1) stack.append(section);
    }
    if (stack.childElementCount) output.push(stack);
  }

  list.replaceChildren(...output);
  status.textContent = !output.length ? "No matching courses or files." :
    files.length ? fileCount + (fileCount === 1 ? " file" : " files") : "";
}

function localPaths() {
  try {
    const paths = JSON.parse(localStorage.getItem(localKey) || "null");
    return Array.isArray(paths) ? paths.filter(path => typeof path === "string") : [];
  } catch {
    return [];
  }
}

function saveLocalPaths(paths) {
  try {
    localStorage.setItem(localKey, JSON.stringify(paths));
  } catch {
    // Browsing still works for this session when storage is unavailable.
  }
}

function localPath(relativePath) {
  const segments = relativePath.replace(/\\/gu, "/").split("/");
  const start = segments.findIndex(segment => /^(studyfile|study-files)$/iu.test(segment));
  return start < 0 ? null : "/" + segments.slice(start).join("/");
}

function setFiles(paths) {
  files = paths.map(parseFile).filter(Boolean).sort((a, b) =>
    collator.compare(a.groupPath, b.groupPath) || collator.compare(a.filename, b.filename)
  );
  controls.hidden = files.length === 0;
  renderLibrary();
  return files.length;
}

function showLocalSource(count = 0) {
  localSource.hidden = false;
  if (count) {
    localText.textContent = `Local preview: ${count} ${count === 1 ? "file" : "files"} loaded. Choose the folder again after adding or removing files.`;
    pickFolder.textContent = "Choose another folder";
    list.hidden = false;
    status.hidden = false;
  } else {
    const reason = location.protocol === "file:" ?
      "This page is open as a local file, so the browser blocks its file index." :
      "The study file index could not be read.";
    localText.textContent = `${reason} Choose the studyfile folder (or the project root) to list your files; the choice is remembered.`;
    pickFolder.textContent = "Choose studyfile folder";
    list.hidden = true;
    status.hidden = true;
    controls.hidden = true;
  }
}

async function loadLibrary() {
  renderLibrary();

  if (location.protocol === "file:") {
    const paths = localPaths();
    showLocalSource(paths.length ? setFiles(paths) : 0);
    return;
  }

  try {
    const response = await fetch("./study-files.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const paths = await response.json();
    if (!Array.isArray(paths)) throw new Error("Invalid study file index");
    setFiles(paths);
  } catch {
    const paths = localPaths();
    showLocalSource(paths.length ? setFiles(paths) : 0);
  }
}

search.addEventListener("input", renderLibrary);
subject.addEventListener("change", renderLibrary);
sort.addEventListener("change", renderLibrary);
pickFolder.addEventListener("click", () => folderInput.click());
folderInput.addEventListener("change", () => {
  const paths = [...folderInput.files]
    .map(file => localPath(file.webkitRelativePath || file.name))
    .filter(Boolean);
  folderInput.value = "";

  const unique = [...new Set(paths)];
  if (!unique.length) {
    showLocalSource(0);
    localText.textContent = "No studyfile or study-files folder was found there. Choose again.";
    return;
  }

  const count = setFiles(unique);
  if (!count) {
    showLocalSource(0);
    localText.textContent = "No files were found in that folder. Choose again.";
    return;
  }
  saveLocalPaths(unique);
  showLocalSource(count);
});
const navigation = document.querySelector("nav");
const links = navigation.querySelectorAll("a");
const intro = document.querySelector("#introduction");
const library = document.querySelector("#study-files");
const updates = document.querySelector("#updates");
let libraryRequested = false;

function showView() {
  const view = new URLSearchParams(location.search).get("view");
  const showFiles = view === "study-files" || (!view && location.hash === "#study-files");
  const showUpdates = view === "updates";
  intro.hidden = showFiles || showUpdates;
  library.hidden = !showFiles;
  updates.hidden = !showUpdates;
  const active = showFiles ? links[1] : showUpdates ? links[2] : links[0];
  navigation.querySelector("[aria-current]").removeAttribute("aria-current");
  active.setAttribute("aria-current", "page");
  document.title = active.textContent + " · Xingjian Jiang";

  if (showFiles && !libraryRequested) {
    libraryRequested = true;
    loadLibrary();
  }
}

for (const link of links) {
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (link.hasAttribute("aria-current")) return;
    history.pushState(null, "", link.href);
    showView();
    window.scrollTo(0, 0);
  });
}
window.addEventListener("popstate", showView);
showView();
