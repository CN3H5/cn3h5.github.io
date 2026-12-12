(() => {
  "use strict";
  const root = document.querySelector("#widgets");
  const $ = selector => root.querySelector(selector);
  const inputs = selector => [...$(selector).querySelectorAll("input")];
  const pad = n => String(n).padStart(2, "0");

  function modes(selector, change) {
    const buttons = [...$(selector).children];
    buttons.forEach((button, index) => {
      button.onclick = () => {
        buttons.forEach(b => b.setAttribute("aria-pressed", b === button));
        change(index);
      };
    });
    buttons[0].click();
  }

  // Use a viewport overlay when native fullscreen is unavailable.
  function expanded(tool, on) {
    tool.classList.toggle("expanded", on);
    const button = tool.querySelector(".expand");
    button.title = on ? "Exit fullscreen" : "Fullscreen";
    button.setAttribute("aria-label", button.title);
  }
  function collapse() {
    const active = $(".expanded");
    if (!active) return;
    expanded(active, false);
    if (document.fullscreenElement === active) document.exitFullscreen().catch(() => {});
  }
  root.querySelectorAll(".expand").forEach(button => {
    const tool = button.closest(".tool");
    expanded(tool, false);
    button.onclick = () => {
      if (tool.matches(".expanded")) return collapse();
      expanded(tool, true);
      tool.requestFullscreen?.().catch(() => {});
    };
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) collapse();
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") collapse(); });
  new MutationObserver(() => { if (root.hidden) collapse(); else tick(); })
    .observe(root, { attributes: true, attributeFilter: ["hidden"] });

  const duration = inputs("#duration");
  const pom = inputs("#pom");
  const states = [duration, [], pom].map(fields => ({
    fields, started: null, saved: 0, rest: false, sessions: 0, notice: ""
  }));
  let mode, audio, ticker;
  const elapsed = (s, now) => s.saved + (s.started === null ? 0 : now - s.started);
  function limit(s) {
    if (s === states[1]) return Infinity;
    if (s === states[2]) return pom[Number(s.rest)].value * 60000;
    return duration.reduce((sum, input) => sum * 60 + Number(input.value), 0) * 1000;
  }
  function format(ms, precise) {
    const seconds = precise ? Math.floor(ms / 1000) : Math.ceil(ms / 1000);
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(pad).join(" : ") + (precise ? "." + pad(Math.floor(ms / 10) % 100) : "");
  }
  function ring() {
    if (!audio || audio.state !== "running") return;
    for (const delay of [0, .4, .8]) {
      const tone = audio.createOscillator(), volume = audio.createGain();
      const t = audio.currentTime + delay;
      tone.frequency.value = 880;
      volume.gain.setValueAtTime(.16, t);
      volume.gain.exponentialRampToValueAtTime(.001, t + .36);
      tone.connect(volume).connect(audio.destination);
      tone.start(t);
      tone.stop(t + .37);
    }
  }
  function render(now) {
    const s = states[mode], watch = mode === 1;
    const running = s.started !== null;
    const used = elapsed(s, now);
    const value = format(watch ? used : Math.max(0, limit(s) - used), watch);
    if ($("#elapsed").textContent !== value) $("#elapsed").textContent = value;
    const label = running ? "Pause" : s.saved && !s.notice ? "Resume" : "Start";
    if ($("#start").textContent !== label) $("#start").textContent = label;
    $("#lap").disabled = !running;
    $("#set-time").hidden = watch || running || (s.saved > 0 && !s.notice);
    for (const field of s.fields) field.disabled = running || s.saved > 0 && !s.notice;
    const status = states.map(item => item.notice).filter(Boolean).join(" · ");
    if ($("#alarm").textContent !== status) $("#alarm").textContent = status;
    const phase = (s.rest ? "Break" : "Focus") + " · " + s.sessions + " completed";
    if ($("#phase").textContent !== phase) $("#phase").textContent = phase;
  }
  function tick() {
    clearTimeout(ticker);
    const now = Date.now();
    for (const s of states) {
      if (s.started === null || elapsed(s, now) < limit(s)) continue;
      s.started = null;
      s.saved = limit(s);
      s.notice = "Time’s up";
      if (s === states[2]) {
        if (!s.rest) s.sessions++;
        s.notice = s.rest ? "Break finished" : "Focus finished";
        s.rest = !s.rest;
        s.saved = 0;
      }
      ring();
    }
    if (!root.hidden) {
      render(now);
      clock(new Date(now));
    }
    // Hidden stopwatches need no refresh. Wake only for a deadline or a visible change.
    let delay = root.hidden ? Infinity : 1000 - now % 1000;
    for (const s of states) {
      if (s.started === null) continue;
      const left = limit(s) - elapsed(s, now);
      delay = Math.min(delay, left);
      if (!root.hidden && s === states[mode]) {
        delay = Math.min(delay, mode === 1 ? 32 : left % 1000 || 1000);
      }
    }
    if (Number.isFinite(delay)) ticker = setTimeout(tick, Math.max(1, delay));
  }
  function settings(open) {
    $("#duration").hidden = !open || mode !== 0;
    $("#pom").hidden = !open || mode !== 2;
    $("#phase").hidden = open || mode !== 2;
    $("#set-time").setAttribute("aria-expanded", open);
    $("#set-time").textContent = open ? "Done" : "Set time";
  }
  $("#set-time").onclick = () => settings($("#set-time").getAttribute("aria-expanded") !== "true");
  $("#start").onclick = () => {
    const s = states[mode], now = Date.now();
    if (s.started !== null) {
      if (elapsed(s, now) >= limit(s)) return tick();
      s.saved = elapsed(s, now);
      s.started = null;
    } else {
      if (s.fields.some(f => !f.validity.valid) || !limit(s)) settings(true);
      if (s.fields.some(f => !f.reportValidity())) return;
      if (!limit(s)) {
        duration[2].setCustomValidity("Enter a duration above zero.");
        duration[2].reportValidity();
        duration[2].setCustomValidity("");
        return;
      }
      if (mode !== 1 && window.AudioContext) {
        try {
          audio ??= new AudioContext();
          audio.resume().catch(() => {});
        } catch { /* Visual alerts remain available. */ }
      }
      if (s.notice) s.saved = 0;
      s.notice = "";
      settings(false);
      s.started = now;
    }
    tick();
  };
  $("#reset").onclick = () => {
    Object.assign(states[mode], { started: null, saved: 0, rest: false, notice: "" });
    if (mode === 1) $("#laps").replaceChildren();
    tick();
  };
  $("#lap").onclick = () => {
    const li = document.createElement("li");
    li.textContent = format(elapsed(states[1], Date.now()), true);
    $("#laps").prepend(li);
  };
  for (const field of [...duration, ...pom]) field.oninput = () => {
    states[mode].notice = "";
    states[mode].saved = 0;
    render(Date.now());
  };

  let lastSecond, lastDay;
  function clock(now) {
    const second = Math.floor(now.getTime() / 1000);
    if (second === lastSecond) return;
    lastSecond = second;
    $("#time").textContent = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join(" : ");
    $("#calendar").textContent = now.toLocaleDateString("en-US", { dateStyle: "full" });
    // Compare calendar dates without daylight-saving offsets.
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    if (lastDay !== today) {
      lastDay = today;
      listEvents();
    }
  }

  const key = "widgets.events.v1";
  const form = $("#event-form"), [name, target] = inputs("#event-form");
  const picker = $("#date-picker"), toggle = $("#date-toggle"), days = $("#date-days");
  matchMedia("(width < 768px)").addEventListener("change", event => {
    if (!event.matches) return;
    if ($(".timing.expanded")) collapse();
    if (picker.matches(":popover-open")) picker.hidePopover();
  });
  const month = $(".date-head select"), year = $(".date-head input");
  const [prev, next, clear, today] = picker.querySelectorAll("button");
  const dateLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
  const longLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" });
  const dayMs = 86400000;
  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  function localDay() {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  }
  function setDate(value) {
    target.value = value;
    toggle.textContent = value ? dateLabel.format(Date.parse(value)) : "Select date";
    picker.hidePopover();
  }
  for (let i = 0; i < 12; i++) {
    const label = new Date(2024, i, 1).toLocaleString("en-US", { month: "long" });
    month.add(new Option(label, i));
  }
  function positionPicker() {
    if (!picker.matches(":popover-open")) return;
    const r = toggle.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const left = Math.min(r.left, width - picker.offsetWidth - 10);
    const below = r.bottom + 8;
    const above = r.top - picker.offsetHeight - 8;
    const top = below + picker.offsetHeight <= innerHeight - 10 ? below
      : above >= 10 ? above : (innerHeight - picker.offsetHeight) / 2;
    picker.style.left = Math.max(10, left) + "px";
    picker.style.top = Math.max(10, top) + "px";
  }
  let cursor;
  function showMonth(ms, focus = false) {
    cursor = Math.max(Date.parse("0001-01-01"), Math.min(Date.parse("9999-12-31"), ms));
    const date = new Date(cursor);
    year.value = date.getUTCFullYear();
    month.selectedIndex = date.getUTCMonth();
    prev.disabled = year.valueAsNumber === 1 && month.selectedIndex === 0;
    next.disabled = year.valueAsNumber === 9999 && month.selectedIndex === 11;
    date.setUTCDate(1);
    const first = date.getTime() - ((date.getUTCDay() + 6) % 7) * dayMs;
    const current = localDay();
    days.replaceChildren();
    for (let i = 0; i < 42; i++) {
      const time = first + dayMs * i;
      const d = new Date(time);
      const button = document.createElement("button");
      button.textContent = d.getUTCDate();
      button.disabled = d.getUTCFullYear() < 1 || d.getUTCFullYear() > 9999;
      button.tabIndex = time === cursor ? 0 : -1;
      button.classList.toggle("outside", d.getUTCMonth() !== month.selectedIndex);
      button.setAttribute("aria-label", longLabel.format(time));
      button.setAttribute("aria-pressed", iso(time) === target.value);
      if (time === current) button.setAttribute("aria-current", "date");
      button.onclick = () => setDate(iso(time));
      days.append(button);
    }
    if (focus) days.querySelector('[tabindex="0"]').focus({ preventScroll: true });
  }
  function changeMonth(offset) {
    const d = new Date(cursor);
    d.setUTCDate(1);
    d.setUTCFullYear(year.validity.valid ? year.valueAsNumber : d.getUTCFullYear(), month.selectedIndex + offset);
    showMonth(d.getTime());
  }
  month.onchange = year.onchange = () => changeMonth(0);
  prev.onclick = () => changeMonth(-1);
  next.onclick = () => changeMonth(1);
  clear.onclick = () => setDate("");
  today.onclick = () => setDate(iso(localDay()));
  days.onkeydown = e => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    showMonth(cursor + step * dayMs, true);
  };
  picker.onbeforetoggle = e => {
    if (e.newState === "open") showMonth(target.value ? Date.parse(target.value) : localDay());
  };
  picker.ontoggle = () => {
    if (!picker.matches(":popover-open")) return;
    positionPicker();
    days.querySelector('[tabindex="0"]').focus({ preventScroll: true });
  };
  window.addEventListener("resize", positionPicker);
  window.addEventListener("scroll", positionPicker);
  new MutationObserver(() => { if (root.hidden) picker.hidePopover(); })
    .observe(root, { attributes: true, attributeFilter: ["hidden"] });
  let events = [], editing = -1;
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "[]");
    events = stored.filter(e => typeof e?.name === "string" && Number.isFinite(Date.parse(e.date)));
  } catch { $("#storage-note").textContent = "Saved events unavailable."; }
  function edit(index) {
    editing = index;
    name.value = events[index]?.name || "";
    setDate(events[index]?.date || "");
    $("#new-event").hidden = true;
    form.hidden = false;
    name.focus();
  }
  function closeForm() {
    editing = -1;
    form.reset();
    setDate("");
    form.hidden = true;
    $("#new-event").hidden = false;
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(events));
      $("#storage-note").textContent = "";
    } catch { $("#storage-note").textContent = "Changes saved for this session only."; }
    closeForm();
    listEvents();
  }
  function listEvents() {
    $("#events").replaceChildren();
    events.forEach((event, i) => {
      const days = (Date.parse(event.date) - lastDay) / 86400000;
      const row = document.createElement("div");
      row.className = "event";
      const title = document.createElement("span"), count = document.createElement("strong");
      title.textContent = event.name;
      const small = document.createElement("small");
      small.textContent = event.date;
      title.append(small);
      count.textContent = days === 0 ? "Today" : Math.abs(days) + (Math.abs(days) === 1 ? " day" : " days") + (days < 0 ? " ago" : "");
      const change = document.createElement("button"), remove = document.createElement("button");
      change.textContent = "Edit";
      change.onclick = () => edit(i);
      remove.textContent = "Delete";
      remove.onclick = () => { events.splice(i, 1); save(); };
      row.append(title, count, change, remove);
      $("#events").append(row);
    });
  }
  $("#new-event").onclick = () => edit(-1);
  $("#cancel-event").onclick = closeForm;
  form.onsubmit = e => {
    e.preventDefault();
    if (!name.value.trim()) return name.focus();
    if (!target.value) return picker.showPopover();
    events[editing < 0 ? events.length : editing] = { name: name.value.trim(), date: target.value };
    save();
  };
  closeForm();
  modes("#timer-modes", index => {
    mode = index;
    settings(false);
    $("#lap").hidden = $("#laps").hidden = mode !== 1;
    tick();
  });
  document.addEventListener("visibilitychange", tick);

  const [min, max] = inputs("#range");
  const [dice, animate] = inputs("#chance");
  const result = $("#result");
  const stage = createChanceStage($("#stage"));
  let randomMode;
  function warn(fields, message) {
    for (const field of fields) {
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", "result");
    }
    result.className = "range-hint";
    result.textContent = message;
  }
  function validRange() {
    const invalid = [min, max].filter(field => !field.validity.valid || !Number.isInteger(field.valueAsNumber));
    if (invalid.length) {
      warn(invalid, "Enter an integer from -2147483648 to 2147483647.");
      return false;
    }
    if (min.valueAsNumber > max.valueAsNumber) {
      warn([min, max], "Min must be less than or equal to Max.");
      return false;
    }
    return true;
  }
  function preview() {
    result.textContent = "";
    result.className = randomMode === 2 ? "coin-result" : "";
    for (const field of [min, max, dice]) {
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    }
    if (randomMode === 0) {
      stage.show(0, []);
      validRange();
      return;
    }
    if (randomMode === 1 && !dice.validity.valid) {
      stage.show(randomMode, []);
      warn([dice], "Enter a whole number from 1 to 6.");
      return;
    }
    const quantity = randomMode === 1 ? dice.valueAsNumber : 1;
    stage.show(randomMode, Array(quantity).fill(1));
  }
  for (const field of [min, max, dice]) {
    field.oninput = preview;
    field.oninvalid = event => {
      event.preventDefault();
      preview();
      field.focus();
    };
  }
  animate.onchange = () => { if (!animate.checked) stage.finish(); };
  modes("#random-modes", index => {
    randomMode = index;
    $("#range").hidden = index !== 0;
    $("#chance").hidden = index === 0;
    dice.parentElement.hidden = index !== 1;
    dice.disabled = index !== 1;
    for (const field of [min, max]) field.disabled = index !== 0;
    $("#generate button").textContent = ["Generate", "Roll", "Flip"][index];
    preview();
  });
  $("#generate").onsubmit = e => {
    e.preventDefault();
    if (!randomMode) {
      if (!validRange()) return;
      const low = min.valueAsNumber, size = max.valueAsNumber - low + 1;
      result.textContent = String(low + Math.floor(Math.random() * size));
      result.className = result.textContent.length > 7 ? "long-number" : "large";
    } else {
      const rolls = randomMode === 1
        ? Array.from({ length: dice.valueAsNumber }, () => 1 + Math.floor(Math.random() * 6))
        : [Math.random() < .5 ? 1 : 2];
      const answer = randomMode === 2 ? (rolls[0] === 1 ? "+" : "-")
        : rolls.length === 1 ? String(rolls[0]) : rolls.join(" + ") + " = " + rolls.reduce((a,b) => a+b);
      result.textContent = "";
      stage.show(randomMode, rolls, animate.checked, () => { result.textContent = answer; });
    }
  };

  const swatch = $("#swatch"), status = $("#copy-status");
  const codes = ["HEX", "RGB", "HSL"].map((type, index) => {
    const row = document.createElement("div");
    const label = document.createElement("label"), field = document.createElement("input");
    label.textContent = type;
    label.htmlFor = field.id = "color-" + type;
    field.spellcheck = false;
    field.oninput = () => {
      const rgb = parseColor(index, field.value.trim());
      field.setAttribute("aria-invalid", !rgb);
      if (rgb) updateColor(rgb, index);
    };
    field.onblur = () => {
      if (field.getAttribute("aria-invalid") !== "true") updateColor(parseColor(0, swatch.value));
    };
    const copy = document.createElement("button");
    copy.textContent = "Copy";
    copy.setAttribute("aria-label", "Copy " + type);
    copy.onclick = async () => {
      if (field.getAttribute("aria-invalid") === "true") {
        status.textContent = "Check the " + type + " value.";
        return field.focus();
      }
      try {
        await navigator.clipboard.writeText(field.value);
        status.textContent = type + " copied";
      } catch {
        field.select();
        status.textContent = "Copy the selected code manually.";
      }
    };
    row.append(label, field, copy);
    $("#codes").append(row);
    return field;
  });
  function parseColor(index, text) {
    if (index === 0) {
      const hex = text.replace(/^#/, "");
      if (!/^[a-f\d]{6}$/i.test(hex)) return null;
      return hex.match(/../g).map(pair => parseInt(pair, 16));
    }
    const parts = text.replace(index === 1 ? /^rgb\((.*)\)$/i : /^hsl\((.*)\)$/i, "$1")
      .trim().split(/\s*,\s*|\s+/);
    if (parts.length !== 3 || !parts.every((v, i) =>
      index === 2 && i ? /^\d+(\.\d+)?%?$/.test(v) : /^\d+(\.\d+)?$/.test(v))) return null;
    const nums = parts.map(parseFloat);
    if (index === 1) return nums.every(n => Number.isInteger(n) && n <= 255) ? nums : null;
    const [h, sat, light] = nums;
    if (h > 360 || sat > 100 || light > 100) return null;
    const l = light / 100, a = sat / 100 * Math.min(l, 1 - l);
    return [0, 8, 4].map(n => {
      const k = (n + h / 30) % 12;
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    });
  }
  function updateColor(rgb, active = -1) {
    const [r, g, b] = rgb.map(n => n / 255);
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
    const l = (hi + lo) / 2;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    const h = !d ? 0 : hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const round = n => Number(n.toFixed(2));
    const hex = "#" + rgb.map(n => n.toString(16).padStart(2, "0")).join("").toUpperCase();
    swatch.value = hex;
    const values = [hex, "rgb(" + rgb.join(", ") + ")",
      "hsl(" + round((h * 60 + 360) % 360) + ", " + round(s * 100) + "%, " + round(l * 100) + "%)"];
    codes.forEach((field, i) => {
      if (i !== active) field.value = values[i];
      field.removeAttribute("aria-invalid");
    });
    status.textContent = "";
  }
  swatch.oninput = () => updateColor(parseColor(0, swatch.value));
  swatch.oninput();
  if (window.EyeDropper) {
    $("#sample").hidden = false;
    $("#sample").onclick = async () => {
      try {
        const color = await new EyeDropper().open();
        updateColor(parseColor(0, color.sRGBHex));
      } catch (error) {
        if (error.name !== "AbortError") status.textContent = "Screen sampling unavailable.";
      }
    };
  }
})();
