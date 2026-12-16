(function () {
  "use strict";

  const P = globalThis.BitPractice;
  const Decoder = globalThis.BitDecoder;
  const Calculator = globalThis.BitCalculator;
  const $ = id => document.getElementById(id);
  const state = { store: null, task: null, calculator: null, nextLevel: null, autoUpgrade: null, timer: null, timedStartedAt: null, resetNotices: new Set() };

  function showError(message) {
    $("storage-error").textContent = message;
    $("storage-error").hidden = false;
  }

  function withErrorReporting(action) {
    try {
      action();
    } catch (error) {
      showError(error instanceof Error ? error.message : "Ein unerwarteter Fehler ist aufgetreten.");
    }
  }

  function formatPoints(points) {
    return points.toLocaleString("de-CH", { maximumFractionDigits: 8 });
  }

  function pointAmount(points) {
    return `${formatPoints(points)} ${points === 1 ? "Punkt" : "Punkte"}`;
  }

  function fillDifficultySelect(select) {
    for (const [level, label] of Object.entries(P.LEVELS)) {
      const option = document.createElement("option");
      option.value = level;
      option.textContent = label;
      select.append(option);
    }
  }

  function celebrate(badge, layer, tier) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    layer.replaceChildren();
    if (tier === 1 || tier === 2) {
      const saber = document.createElement("span");
      saber.className = `light-saber${tier === 2 ? " jedi-saber" : ""}`;
      layer.append(saber);
    } else if (tier === 3) {
      const symbols = ["⭐", "✨", "🌟"];
      const count = 36;
      for (let index = 0; index < count; index += 1) {
        const particle = document.createElement("span");
        particle.textContent = symbols[index % symbols.length];
        particle.className = "star-burst";
        const angle = (index % 21) * 2 * Math.PI / 21;
        particle.style.setProperty("--x", `${8 + (index * 37 % 84)}%`);
        particle.style.setProperty("--y", `${20 + (index * 31 % 55)}%`);
        particle.style.setProperty("--dx", `${Math.round(Math.cos(angle) * 100)}px`);
        particle.style.setProperty("--dy", `${Math.round(Math.sin(angle) * 70)}px`);
        particle.style.setProperty("--delay", `${(index % 7) * 0.08}s`);
        particle.style.setProperty("--spin", `${index % 2 ? 180 : -180}deg`);
        layer.append(particle);
      }
    } else {
      const figure = document.createElement("span");
      figure.className = ["", "", "", "", "yoda-figure", "x-wing", "death-star"][tier];
      layer.append(figure);
    }
    badge.classList.remove("celebrate");
    void badge.offsetWidth;
    badge.classList.add("celebrate");
  }

  function celebrateMilestones(badge, layer, area, milestones, onComplete) {
    let index = 0;
    function next() {
      if (index >= milestones.length) {
        badge.disabled = false;
        onComplete();
        return;
      }
      const tier = milestones[index++];
      function complete() {
        badge.removeEventListener("animationend", ended);
        badge.removeEventListener("animationcancel", ended);
        withErrorReporting(() => {
          state.store.acknowledgeMilestone(area, tier);
          if (tier === P.RANKS.length - 1) {
            state.resetNotices.add(area);
            updateOverview();
          } else next();
        });
      }
      function ended(event) {
        if (event.target !== badge || event.animationName !== "celebration-badge") return;
        if (event.type === "animationcancel" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          badge.removeEventListener("animationend", ended);
          badge.removeEventListener("animationcancel", ended);
          return;
        }
        complete();
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        complete();
      } else {
        badge.addEventListener("animationend", ended);
        badge.addEventListener("animationcancel", ended);
        celebrate(badge, layer, tier);
      }
    }
    badge.disabled = true;
    next();
  }

  function updateOverview() {
    const areas = $("task-areas");
    areas.replaceChildren();
    const pending = state.store.pendingMilestones();
    const queued = [];
    for (const [key, area] of Object.entries(P.AREAS)) {
      const card = document.createElement("section");
      card.className = "area-card";
      const celebration = document.createElement("div");
      celebration.className = "celebration-layer";
      celebration.setAttribute("aria-hidden", "true");
      const tier = state.store.areaMilestone(key);
      card.dataset.secure = String(tier >= 2);

      const heading = document.createElement("div");
      heading.className = "area-heading";
      const title = document.createElement("h2");
      title.textContent = area.label;
      const badge = document.createElement("button");
      badge.type = "button";
      badge.className = "area-status";
      badge.textContent = P.RANKS[tier];
      badge.dataset.tooltip = tier === P.RANKS.length - 1
        ? `Höchste Stufe erreicht: Darth Vader mit mindestens ${area.step * tier} Punkten in jeder Aufgabenstellung. Die Animation setzt diesen Bereich zurück.`
        : `Nächste Stufe: ${P.RANKS[tier + 1]} ab ${area.step * (tier + 1)} Punkten in jeder Aufgabenstellung.`;
      const replayLabel = tier === P.RANKS.length - 1 ? " Animation abspielen und Bereich zurücksetzen."
        : tier ? " Animation erneut abspielen." : "";
      badge.setAttribute("aria-label", `${badge.textContent}. ${badge.dataset.tooltip}${replayLabel}`);
      function startNewRound(confirmReset) {
        if (confirmReset && !window.confirm(`Den Lernstand und die Aufgabenhistorie für ${area.label} zurücksetzen und neu beginnen?`)) return;
        state.store.requestAreaReset(key);
        updateOverview();
      }
      badge.addEventListener("click", () => withErrorReporting(() => {
        if (tier === P.RANKS.length - 1) startNewRound(state.store.areaHeld(key));
        else if (tier) celebrate(badge, celebration, tier);
      }));
      badge.addEventListener("animationend", event => {
        if (event.target === badge && event.animationName === "celebration-badge") badge.classList.remove("celebrate");
      });
      badge.addEventListener("animationcancel", event => {
        if (event.target === badge && event.animationName === "celebration-badge" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches) badge.classList.remove("celebrate");
      });
      heading.append(title, badge);
      if (state.store.areaHeld(key)) {
        const restart = document.createElement("button");
        restart.type = "button";
        restart.className = "area-restart";
        restart.textContent = "Neue Runde starten";
        restart.addEventListener("click", () => withErrorReporting(() => startNewRound(true)));
        heading.append(restart);
      }

      const exercises = document.createElement("div");
      exercises.className = "exercise-grid";
      for (const exercise of area.exercises) {
        const definition = P.EXERCISES[exercise];
        const item = document.createElement("article");
        item.className = "exercise-card";
        const exerciseTitle = document.createElement("h3");
        exerciseTitle.textContent = definition.label;
        const points = document.createElement("p");
        points.className = "exercise-points";
        points.textContent = pointAmount(state.store.summary(exercise).points);
        const exerciseHeading = document.createElement("div");
        exerciseHeading.className = "exercise-heading";
        exerciseHeading.append(exerciseTitle, points);
        const link = document.createElement("a");
        link.className = "button-link";
        link.textContent = "Üben →";
        link.href = `practice.html?exercise=${encodeURIComponent(exercise)}&level=${P.recommendedDifficulty(state.store.summary(exercise).points, key)}`;
        item.append(exerciseHeading, link);
        exercises.append(item);
      }
      card.append(heading);
      if (state.resetNotices.has(key)) {
        const notice = document.createElement("p");
        notice.className = "feedback area-reset-notice";
        notice.setAttribute("role", "status");
        notice.textContent = `Darth Vader erreicht! Punkte und Aufgabenhistorie für ${area.label} wurden zurückgesetzt. Eine neue Runde beginnt.`;
        card.append(notice);
      }
      card.append(exercises, celebration);
      areas.append(card);
      if (pending[key]?.length) queued.push({ badge, celebration, key, milestones: pending[key] });
    }
    function playNextArea() {
      const next = queued.shift();
      if (next && next.badge.isConnected) {
        celebrateMilestones(next.badge, next.celebration, next.key, next.milestones, playNextArea);
      }
    }
    queueMicrotask(playNextArea);
  }

  function updateVisualizerLink(task) {
    $("visualizer-link").hidden = task.type === "radix";
    if (task.type === "radix") return;
    const url = new URL("index.html", window.location.href);
    url.searchParams.set("bits", task.bits);
    url.searchParams.set("exercise", task.exercise);
    url.searchParams.set("taskLabel", task.label);
    url.searchParams.set("valueLabel", task.sourceLabel);
    url.searchParams.set("value", task.sourceValue);
    url.searchParams.set("level", P.baseLevel(task.level));
    if (task.type === "integer") {
      url.searchParams.set("encoding", "integer");
      url.searchParams.set("integerSize", String(task.bitCount));
    } else if (task.type === "character") {
      url.searchParams.set("encoding", "character");
      url.searchParams.set("charset", task.charset);
    } else {
      url.searchParams.set("encoding", "color");
      url.searchParams.set("colorDepth", String(task.bitCount));
      url.searchParams.set("colorSpace", "rgb");
    }
    $("visualizer-link").href = url.href;
  }

  function updateProgressPresentation(task, completedResult = null) {
    const progress = state.store.getProgress(task);
    $("exercise-score").textContent = pointAmount(progress.points);
    const tier = P.rankIndex(progress.points, task.area);
    $("exercise-rank").textContent = P.RANKS[tier];
    $("exercise-score").dataset.motion = tier >= 3 ? "spin" : tier >= 2 ? "wobble" : tier >= 1 ? "pulse" : "";

    const recommendation = $("difficulty-recommendation");
    recommendation.replaceChildren();
    recommendation.textContent = state.autoUpgrade
      ? `Du bist bereit für die nächste Stufe: automatisch auf ${P.LEVELS[state.autoUpgrade]} umgestellt. (Leichtere Aufgaben geben ab jetzt weniger Punkte.)`
      : progress.levelGap > 0 ? "Leichtere Aufgaben geben weniger Punkte." : "";
    recommendation.hidden = !recommendation.textContent;

    if (completedResult) {
      $("reward-preview").textContent = `Für diese Lösung: +${pointAmount(completedResult.pointsAwarded)}.`;
      return progress;
    }
    const penalties = [];
    if (progress.levelGap) penalties.push(`Schwierigkeit ×0,5 pro fehlender Stufe (${progress.levelGap})`);
    if (progress.wrongAttempts) {
      const attempts = progress.wrongAttempts === 1
        ? "1 falscher Versuch"
        : `${progress.wrongAttempts} falsche Versuche`;
      penalties.push(`${attempts}: ×0,5 je Versuch`);
    }
    if (progress.helperUsed) penalties.push("Hilfsmittel genutzt: ×0,5");
    const factors = penalties.length ? ` (${penalties.join("; ")})` : "";
    const timing = state.timedStartedAt === null ? null : P.timerState(task.level, Math.max(0, Date.now() - state.timedStartedAt));
    $("reward-preview").textContent = `Bei richtiger Lösung: +${pointAmount(progress.pointsAwarded * (timing ? timing.multiplier : 1))}${factors}.`;
    return progress;
  }

  function updateTaskUrl(task, replace = false) {
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("exercise", task.exercise);
    url.searchParams.set("level", task.level);
    url.searchParams.set("seed", task.seed);
    url.searchParams.set("v", String(task.format));
    window.history[replace ? "replaceState" : "pushState"]({}, "", url);
  }

  function mountCalculator() {
    if (state.calculator) return;
    state.calculator = Calculator.createCalculator({
      base: 10,
      onBaseChange() {},
      onAccept() {}
    });
    state.calculator.mount($("calculator-container"));
  }

  function showQuestionValue(task) {
    const value = $("task-value");
    value.replaceChildren();
    if (task.type === "integer") {
      $("task-prompt").textContent = task.direction === "forward"
        ? "Wandle die Bitfolge in eine Dezimalzahl um."
        : `Schreibe die Dezimalzahl als genau ${task.bitCount} Bits.`;
      $("task-encoding").textContent = `Vorzeichenlose Binärzahl · ${task.bitCount} Bit`;
      value.innerHTML = task.direction === "forward"
        ? `<code>${task.bits}</code>`
        : `<code>${task.value}</code><span class="muted"> dezimal</span>`;
      $("answer-label").textContent = task.direction === "forward" ? "Dezimalzahl" : "Bitfolge";
      $("answer-input").placeholder = task.direction === "forward" ? "z. B. 75" : `z. B. ${"0".repeat(task.bitCount - 1)}1`;
      $("answer-input").inputMode = task.direction === "forward" ? "numeric" : "text";
    } else if (task.type === "radix") {
      $("task-prompt").textContent = `Wandle die Zahl von Basis ${task.sourceBase} in Basis ${task.targetBase} um.`;
      $("task-encoding").textContent = `Basis ${task.sourceBase} → Basis ${task.targetBase}`;
      const code = document.createElement("code");
      code.textContent = task.sourceValue;
      const base = document.createElement("sub");
      base.textContent = String(task.sourceBase);
      code.append(base);
      value.append(code);
      $("answer-label").textContent = `Zahl zur Basis ${task.targetBase}`;
      $("answer-input").placeholder = task.targetBase === 16 ? "Ziffern 0–9 und A–F" : `Ziffern 0–${task.targetBase - 1}`;
      $("answer-input").inputMode = task.targetBase === 16 ? "text" : "numeric";
    } else if (task.type === "character") {
      $("task-prompt").textContent = task.direction === "forward"
        ? "Welches Zeichen ist durch diese 8 Bits codiert?"
        : "Welche 8 Bits codieren das angezeigte Zeichen?";
      $("task-encoding").textContent = `${task.encodingLabel} · 8 Bit`;
      const display = task.direction === "forward" ? task.bits : task.characterLabel;
      const shown = document.createElement(task.direction === "forward" ? "code" : "span");
      shown.textContent = display;
      if (task.direction === "reverse") shown.className = "target-character";
      value.append(shown);
      $("answer-label").textContent = task.direction === "forward" ? "Zeichen" : "Bitfolge";
      $("answer-input").placeholder = task.direction === "forward" ? "Zeichen eingeben" : "z. B. 01000001";
      $("answer-input").inputMode = "text";
    } else {
      const current = task.format === 4;
      const hexadecimal = P.baseLevel(task.level) !== "hard";
      $("task-prompt").textContent = current
        ? task.direction === "forward"
          ? `Wähle die Farbe, die ${hexadecimal ? "diesem Hexcode" : "dieser Bitfolge"} entspricht.`
          : `Gib die Farbe als ${hexadecimal ? "sechsstelligen Hexcode" : "24-Bit-Folge"} ein.`
        : task.direction === "forward"
          ? "Welche Farbe stellt diese Bitfolge im RGB-Farbraum dar?"
          : `Welche ${task.bitCount}-Bit-Folge codiert diese RGB-Farbe?`;
      $("task-encoding").textContent = current
        ? `RGB · 24 Bit · ${hexadecimal ? "Hexadezimal" : "Binär"} · Abweichung pro Kanal: ${{
          easy: "höchstens 50", medium: "unter 30", hard: "unter 15"
        }[P.baseLevel(task.level)]}`
        : `RGB · ${task.bitCount} Bit`;
      if (task.direction === "forward") {
        const code = document.createElement("code");
        code.textContent = current && hexadecimal ? task.color.hex : task.bits;
        value.append(code);
      } else {
        const color = document.createElement("div");
        color.className = `target-color${current ? " current-color" : ""}`;
        const swatch = document.createElement("span");
        swatch.className = "color-swatch";
        swatch.style.backgroundColor = task.color.css;
        swatch.setAttribute("role", "img");
        swatch.setAttribute("aria-label", current ? "Zielfarbe" : `Farbvorschau ${task.color.hex}`);
        color.append(swatch);
        if (!current) {
          const label = document.createElement("code");
          label.textContent = task.color.hex;
          color.append(label);
        }
        value.append(color);
      }
      $("answer-label").textContent = current && hexadecimal ? "Hexcode (6 Stellen)" : "Bitfolge";
      $("answer-input").placeholder = current ? (hexadecimal ? "z. B. #FF8040" : "24 Bits eingeben") : "z. B. 111000";
      $("answer-input").inputMode = "text";
    }
    $("calculator-help").hidden = !["integer", "radix"].includes(task.type);
    renderPlaceValueHelp(task);
    $("hex-digit-help").hidden = !(
      (task.type === "radix" && (task.sourceBase === 16 || task.targetBase === 16)) ||
      (task.type === "color" && (task.format !== 4 || P.baseLevel(task.level) !== "hard"))
    );
    $("calculator-help-description").textContent = task.type === "radix"
      ? "Der Rechner unterstützt Dezimal- und Hexadezimalrechnungen. Andere Basen kannst du mit Stellenwerten umrechnen. Das Ergebnis wird nicht automatisch übernommen."
      : "Nutze den Rechner zum Nachvollziehen. Das Ergebnis wird nicht automatisch in deine Antwort übernommen.";
    $("character-help").hidden = task.type !== "character";
    $("color-help").hidden = task.type !== "color";
  }

  function renderPlaceValueHelp(task) {
    const container = $("place-value-help");
    container.replaceChildren();
    container.hidden = !["integer", "radix"].includes(task.type);
    if (container.hidden) return;

    const sourceBase = task.type === "radix" ? task.sourceBase : task.direction === "forward" ? 2 : 10;
    const targetBase = task.type === "radix" ? task.targetBase : task.direction === "forward" ? 10 : 2;
    const sourceDigits = Array.from(task.sourceValue);

    function appendTable(base, length, title, digits) {
      const scroller = document.createElement("div");
      scroller.className = "weights-scroll";
      scroller.tabIndex = 0;
      scroller.setAttribute("role", "region");
      scroller.setAttribute("aria-label", title);
      const table = document.createElement("table");
      table.className = "weights";
      const caption = document.createElement("caption");
      caption.textContent = title;
      const body = document.createElement("tbody");
      const weights = document.createElement("tr");
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = "Stellenwert";
      weights.append(heading);
      for (const { exponent, value } of P.placeValues(base, length)) {
        const cell = document.createElement("td");
        const power = document.createElement("sup");
        power.textContent = String(exponent);
        cell.append(String(base), power, ` = ${value}`);
        weights.append(cell);
      }
      body.append(weights);
      const row = document.createElement("tr");
      const label = document.createElement("th");
      label.scope = "row";
      label.textContent = "Ziffer";
      row.append(label);
      for (const digit of digits) {
        const cell = document.createElement("td");
        cell.textContent = digit;
        row.append(cell);
      }
      body.append(row);
      table.append(caption, body);
      scroller.append(table);
      container.append(scroller);
    }

    appendTable(sourceBase, sourceDigits.length, `Gegebener Wert · Basis ${sourceBase}`, sourceDigits);
    if (targetBase !== 10) {
      const length = task.type === "integer" ? task.bitCount : task.expected.length;
      appendTable(targetBase, length, `Stellenwerte der Zielbasis ${targetBase}`, Array(length).fill("?"));
    }
  }

  function renderColorHelper(task) {
    const container = $("color-sliders");
    container.replaceChildren();
    const current = task.type === "color" && task.format === 4;
    $("color-help-description").textContent = current
      ? "RGB teilt die Bitfolge in gleich lange Abschnitte für Rot, Grün und Blau. Die Regler zeigen eine Vorschau und verändern deine Antwort nicht."
      : "RGB teilt die Bitfolge in gleich lange Abschnitte für Rot, Grün und Blau. Pro Kanal bedeutet 0 keine und der größte Wert volle Intensität.";
    container.hidden = !current;
    $("color-helper-preview").hidden = !current;
    if (!current) return;
    container.className = "color-helper";
    const showValues = task.level === "easy";
    const channels = [["Rot", "#bb3649"], ["Grün", "#138052"], ["Blau", "#3775bb"]];
    channels.forEach(([name, color], index) => {
      const channel = document.createElement("div");
      channel.className = "channel-detail";
      channel.innerHTML = `<div class="channel-heading"><label for="helper-channel-${index}">${name}</label></div>
        <div class="channel-controls"><div class="channel-scale">
          <input id="helper-channel-${index}" class="channel-slider" type="range" min="0" max="255" value="0"
            style="--channel-color:${color};--channel-gradient:linear-gradient(to right, #e6eceb, ${color})">
          ${showValues ? '<div class="range-limits"><span>00<sub>16</sub></span><span>FF<sub>16</sub></span></div>' : ""}
        </div>${showValues ? `<output class="channel-current" for="helper-channel-${index}">00<sub>16</sub></output>` : ""}</div>`;
      container.append(channel);
    });
    updateColorHelper();
  }

  function updateColorHelper() {
    const sliders = [...$("color-sliders").querySelectorAll("input")];
    const rgb = sliders.map(slider => Number(slider.value));
    sliders.forEach(slider => {
      const output = slider.closest(".channel-controls").querySelector("output");
      if (output) output.innerHTML = `${Number(slider.value).toString(16).toUpperCase().padStart(2, "0")}<sub>16</sub>`;
    });
    $("color-helper-preview").style.backgroundColor = `rgb(${rgb.join(", ")})`;
  }

  function renderCharacterTable(task) {
    const body = $("character-table-body");
    body.replaceChildren();
    const head = $("character-table-head");
    head.replaceChildren();
    if (task.type !== "character") return;
    const showBinary = P.baseLevel(task.level) !== "hard";
    for (const label of ["Dez", "Hex", ...(showBinary ? ["Bin"] : []), "Zeichen"]) {
      const heading = document.createElement("th");
      heading.scope = "col";
      heading.textContent = label;
      head.append(heading);
    }
    $("character-table-title").textContent = task.charset === "ascii" ? "ASCII-Liste" : "ASCII (Windows-1252-Variante mit Umlauten)";
    $("character-extension-hint").hidden = task.charset === "ascii";
    const count = task.charset === "ascii" ? 128 : 256;
    for (const entry of Decoder.characterTable(task.charset).slice(0, count)) {
      const row = document.createElement("tr");
      for (const value of [String(entry.index), entry.index.toString(16).toUpperCase().padStart(2, "0"),
        ...(showBinary ? [entry.index.toString(2).padStart(8, "0")] : []), entry.label]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      body.append(row);
    }
  }

  function showColorOptions(task) {
    const fieldset = $("color-answer");
    const container = $("color-choices");
    container.replaceChildren();
    const picker = task.inputKind === "picker";
    const show = task.inputKind === "color";
    fieldset.hidden = !show;
    $("color-picker-control").hidden = !picker;
    $("color-picker-control").disabled = false;
    $("color-picker-hue").value = "0";
    $("color-picker-saturation").value = "100";
    $("color-picker-value").value = "0";
    updateColorPicker();
    $("answer-input").hidden = show || picker;
    $("answer-label").hidden = show || picker;
    if (!show) return;
    for (const [index, option] of task.options.entries()) {
      const label = document.createElement("label");
      label.className = "color-choice";
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "color-choice";
      radio.value = option.hex;
      radio.setAttribute("aria-label", `Farbe ${index + 1}, ${option.hex}`);
      const swatch = document.createElement("span");
      swatch.className = "color-swatch";
      swatch.style.backgroundColor = option.css;
      const code = document.createElement("code");
      code.textContent = option.hex;
      label.append(radio, swatch, code);
      container.append(label);
    }
  }

  function updateColorPicker() {
    const hue = Number($("color-picker-hue").value);
    const saturation = Number($("color-picker-saturation").value);
    const brightness = Number($("color-picker-value").value);
    const hex = P.hsvToHex(hue, saturation, brightness);
    $("color-picker-preview").style.backgroundColor = hex;
    $("color-picker-preview").setAttribute("aria-label", `Gewählte Farbe ${hex}`);
    $("color-picker-palette").style.setProperty("--picker-hue", `hsl(${hue} 100% 50%)`);
    $("color-picker-marker").style.left = `${saturation}%`;
    $("color-picker-marker").style.top = `${100 - brightness}%`;
    return hex;
  }

  function choosePaletteColor(event) {
    if ($("color-picker-control").disabled) return;
    const palette = $("color-picker-palette");
    const bounds = palette.getBoundingClientRect();
    $("color-picker-saturation").value = String(Math.round(Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)) * 100));
    $("color-picker-value").value = String(Math.round(Math.max(0, Math.min(1, 1 - (event.clientY - bounds.top) / bounds.height)) * 100));
    updateColorPicker();
  }

  function stopTaskTimer() {
    if (state.timer !== null) clearInterval(state.timer);
    state.timer = null;
    state.timedStartedAt = null;
  }

  function expireTask() {
    const task = state.task;
    if (state.timer !== null) clearInterval(state.timer);
    state.timer = null;
    state.store.expireTimedTask(task);
    $("check-answer").disabled = true;
    $("answer-input").disabled = true;
    $("color-picker-control").disabled = true;
    $("color-choices").querySelectorAll("input").forEach(input => { input.disabled = true; });
    $("new-task").textContent = "Nächste Aufgabe →";
    $("timer-display").textContent = "Zeit abgelaufen.";
    $("timer-progress").value = 0;
    $("answer-feedback").textContent = "Zeit abgelaufen – 0 Punkte. Starte die nächste Aufgabe, wenn du bereit bist.";
    $("answer-feedback").className = "feedback error";
    $("answer-feedback").hidden = false;
    $("reward-preview").textContent = "Für diese Aufgabe: 0 Punkte.";
    $("new-task").focus();
  }

  function updateTaskTimer() {
    const elapsed = Math.max(0, Date.now() - state.timedStartedAt);
    const timing = P.timerState(state.task.level, elapsed);
    if (timing.expired) {
      expireTask();
      return false;
    }
    const remaining = timing.pressure ? timing.remaining : timing.grace - elapsed;
    $("timer-display").textContent = `Noch ${(remaining / 1000).toFixed(1)} Sekunden${timing.pressure ? " – Punktwert sinkt." : "."}`;
    $("task-timer").dataset.pressure = String(timing.pressure);
    $("timer-progress").value = remaining / timing.grace;
    updateProgressPresentation(state.task);
    return true;
  }

  function renderTask(task) {
    stopTaskTimer();
    state.task = task;
    state.nextLevel = task.level;
    state.autoUpgrade = null;
    $("overview-view").hidden = true;
    $("task-view").hidden = false;
    $("overview-brand").hidden = true;
    $("task-brand").hidden = false;
    $("overview-visualizer-link").hidden = true;
    $("storage-error").hidden = true;
    $("task-category").textContent = P.AREAS[task.area].label;
    let title = task.label;
    if (task.exercise === "decimal-hex") {
      title = task.sourceBase === 10 ? "Dezimal → Hexadezimal" : "Hexadezimal → Dezimal";
    } else if (task.exercise === "base-conversion") {
      const baseLabel = base => `Basis ${base}${base === 10 ? " (Dezimal)" : ""}`;
      title = `${baseLabel(task.sourceBase)} → ${baseLabel(task.targetBase)}`;
    }
    $("task-title").textContent = title;
    $("task-difficulty").value = task.level;
    $("answer-form").hidden = false;
    $("check-answer").disabled = false;
    $("new-task").disabled = false;
    $("task-difficulty").disabled = false;
    $("check-answer").textContent = "Prüfen";
    $("new-task").textContent = "Neue Aufgabe →";
    $("answer-feedback").hidden = true;
    $("answer-feedback").className = "feedback";
    $("color-feedback").hidden = true;
    $("color-feedback").replaceChildren();
    $("answer-input").value = "";
    $("answer-input").disabled = false;
    $("answer-input").setAttribute("aria-invalid", "false");
    $("color-choices").replaceChildren();
    $("helper-panel").open = false;
    if (state.calculator) state.calculator.close();
    showQuestionValue(task);
    renderCharacterTable(task);
    renderColorHelper(task);
    showColorOptions(task);
    updateVisualizerLink(task);
    mountCalculator();
    updateProgressPresentation(task);

    const record = state.store.getRecord(task.id);
    const timed = Boolean(P.timerState(task.level, 0));
    $("helper-panel").hidden = timed;
    $("task-timer").hidden = !timed;
    $("task-timer").dataset.pressure = "false";
    if (record && record.solved) {
      if (record.autoUpgrade) {
        state.nextLevel = record.autoUpgrade;
        state.autoUpgrade = record.autoUpgrade;
        $("task-difficulty").value = state.nextLevel;
      }
      $("answer-form").hidden = false;
      $("check-answer").disabled = true;
      $("answer-input").disabled = true;
      $("color-picker-control").disabled = true;
      $("color-choices").querySelectorAll("input").forEach(input => { input.disabled = true; });
      $("new-task").textContent = "Nächste Aufgabe →";
      $("answer-feedback").textContent = record.expired ? "Diese Aufgabe ist bereits abgelaufen: 0 Punkte. Starte die nächste Aufgabe, wenn du bereit bist."
        : `Diese Aufgabe wurde bereits gelöst: +${pointAmount(record.points)}.`;
      $("answer-feedback").className = record.expired ? "feedback error" : "feedback success";
      $("answer-feedback").hidden = false;
      updateProgressPresentation(task, { pointsAwarded: record.points });
      if (timed) {
        $("timer-display").textContent = record.expired ? "Zeit abgelaufen." : "Aufgabe abgeschlossen.";
        $("timer-progress").value = 0;
      }
      if (record.expired) $("new-task").focus();
    } else if (timed) {
      state.timedStartedAt = state.store.startTimedTask(task);
      if (updateTaskTimer()) state.timer = setInterval(() => withErrorReporting(updateTaskTimer), 50);
    }
  }

  function loadTask(exercise, level, seed, historyMode, format) {
    const task = P.createTask(exercise, level, seed, format);
    renderTask(task);
    if (historyMode !== "keep") updateTaskUrl(task, historyMode === "replace");
  }

  function showOverview() {
    stopTaskTimer();
    state.resetNotices.clear();
    $("task-view").hidden = true;
    $("overview-view").hidden = false;
    $("overview-brand").hidden = false;
    $("task-brand").hidden = true;
    $("overview-visualizer-link").hidden = false;
    $("storage-error").hidden = true;
    updateOverview();
  }

  function routeFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const exercise = params.get("exercise");
    if (!exercise) {
      showOverview();
      return;
    }
    const level = params.get("level") || "easy";
    const seed = params.get("seed");
    try {
      const version = params.get("v");
      const format = version === null ? (seed ? 1 : undefined) : Number(version);
      loadTask(exercise, level, seed || undefined, seed ? "keep" : "replace", format);
    } catch (error) {
      showOverview();
      showError(error instanceof Error ? error.message : "Die Aufgabe konnte nicht geladen werden.");
    }
  }

  function createNextTask(level = state.nextLevel) {
    const task = P.createNextTask(state.task, level);
    renderTask(task);
    updateTaskUrl(task);
    focusAnswer();
  }

  function focusAnswer() {
    if (state.task.inputKind === "color") $("color-choices").querySelector("input").focus();
    else if (state.task.inputKind === "picker") $("color-picker-hue").focus();
    else $("answer-input").focus();
  }

  function showColorFeedback(task, comparison) {
    const container = $("color-feedback");
    container.replaceChildren();
    const colors = document.createElement("div");
    colors.className = "color-comparison";
    for (const [label, hex, rgb] of [
      ["Zielfarbe", task.color.hex, task.color.rgb],
      ["Deine Farbe", comparison.hex, comparison.rgb]
    ]) {
      const item = document.createElement("div");
      const swatch = document.createElement("span");
      swatch.className = "color-swatch";
      swatch.style.backgroundColor = hex;
      swatch.setAttribute("role", "img");
      swatch.setAttribute("aria-label", `${label} ${hex}`);
      const description = document.createElement("p");
      description.textContent = `${label}: ${hex} (RGB ${rgb.join(", ")})`;
      item.append(swatch, description);
      colors.append(item);
    }
    const deviation = document.createElement("p");
    deviation.textContent = `Abweichung: Rot ${comparison.differences[0]}, Grün ${comparison.differences[1]}, Blau ${comparison.differences[2]} (maximal ${comparison.maximum} pro Kanal).`;
    container.append(colors, deviation);
    container.hidden = false;
  }

  function submitAnswer(event) {
    event.preventDefault();
    if (!state.task || $("check-answer").disabled) return;
    const now = Date.now();
    if (state.timedStartedAt !== null && P.timerState(state.task.level, Math.max(0, now - state.timedStartedAt)).expired) {
      expireTask();
      return;
    }
    $("helper-panel").open = false;
    if (state.calculator) state.calculator.close();
    $("color-feedback").hidden = true;
    let answer;
    if (state.task.inputKind === "picker") {
      answer = updateColorPicker();
    } else if (state.task.inputKind === "color") {
      answer = new FormData($("answer-form")).get("color-choice");
      if (typeof answer !== "string") {
        $("answer-feedback").textContent = "Wähle zuerst eine Farbe aus.";
        $("answer-feedback").className = "feedback";
        $("answer-feedback").hidden = false;
        return;
      }
    } else {
      answer = $("answer-input").value;
      if (!answer.trim()) {
        $("answer-feedback").textContent = "Gib zuerst deine Antwort ein.";
        $("answer-feedback").className = "feedback";
        $("answer-feedback").hidden = false;
        $("answer-input").setAttribute("aria-invalid", "true");
        $("answer-input").focus();
        return;
      }
    }

    const invalidDigit = P.invalidBaseDigit(state.task, answer);
    const digitHint = invalidDigit ? `Die Ziffer „${invalidDigit.digit}“ ist in Basis ${invalidDigit.base} nicht erlaubt.` : "";
    const comparison = state.task.type === "color" && state.task.format === 4
      ? P.evaluateColorAnswer(state.task, answer) : null;
    if (state.task.type === "color" && state.task.format === 4 && !comparison) {
      $("color-feedback").hidden = true;
      $("answer-feedback").textContent = digitHint || (state.task.inputKind === "hex"
        ? "Gib einen Hexcode mit genau sechs Stellen ein, optional mit #."
        : "Gib genau 24 Bits aus 0 und 1 ein.");
      $("answer-feedback").className = "feedback error";
      $("answer-feedback").hidden = false;
      $("answer-input").setAttribute("aria-invalid", "true");
      focusAnswer();
      return;
    }
    const correct = comparison ? comparison.correct : P.checkAnswer(state.task, answer);
    const result = state.store.attempt(state.task, correct, now);
    if (result.expired) {
      expireTask();
      return;
    }
    $("answer-feedback").hidden = false;
    if (comparison) showColorFeedback(state.task, comparison);
    if (!correct) {
      const bits = answer.trim();
      const lengthHint = state.task.exercise === "decimal-to-binary" && /^[01]+$/.test(bits) && bits.length !== state.task.bitCount
        ? `Deine Antwort hat ${bits.length} statt ${state.task.bitCount} Bits.`
        : "";
      const timing = state.timedStartedAt === null ? null : P.timerState(state.task.level, Math.max(0, now - state.timedStartedAt));
      const hints = [digitHint, lengthHint].filter(Boolean).join(" ");
      $("answer-feedback").textContent = `Noch nicht ganz.${hints ? ` ${hints}` : ""} Prüfe deine Herleitung und versuche es erneut. Bei richtiger Lösung gibt es jetzt ${pointAmount(result.pointsAwarded * (timing ? timing.multiplier : 1))}.`;
      $("answer-feedback").className = "feedback error";
      $("answer-input").setAttribute("aria-invalid", "true");
      focusAnswer();
      updateProgressPresentation(state.task);
      return;
    }

    stopTaskTimer();
    if (!$("task-timer").hidden) {
      $("timer-display").textContent = "Aufgabe abgeschlossen.";
      $("timer-progress").value = 0;
    }
    $("check-answer").disabled = true;
    $("answer-input").disabled = true;
    $("color-picker-control").disabled = true;
    $("color-choices").querySelectorAll("input").forEach(input => { input.disabled = true; });
    $("answer-input").setAttribute("aria-invalid", "false");
    $("answer-feedback").textContent = result.areaSecured
      ? `Richtig! +${pointAmount(result.pointsAwarded)}. Der Bereich ${P.AREAS[state.task.area].label} ist jetzt sicher: mindestens ${P.AREAS[state.task.area].step * 2} Punkte in jeder Aufgabenstellung.`
      : `Richtig! +${pointAmount(result.pointsAwarded)}.`;
    $("answer-feedback").className = result.areaSecured ? "feedback success milestone" : "feedback success";
    $("new-task").textContent = "Nächste Aufgabe →";
    if (result.autoUpgrade) {
      state.nextLevel = result.autoUpgrade;
      state.autoUpgrade = state.nextLevel;
      $("task-difficulty").value = state.nextLevel;
    }
    updateProgressPresentation(state.task, result);
    $("new-task").focus();
  }

  function markHelperUsed() {
    state.store.markHelperUsed(state.task);
    const record = state.store.getRecord(state.task.id);
    updateProgressPresentation(state.task, record && record.solved ? { pointsAwarded: record.points } : null);
  }

  function openHelper() {
    markHelperUsed();
    $("helper-panel").open = true;
    if (["integer", "radix"].includes(state.task.type)) {
      state.calculator.open($("calculator-container"));
      $("place-value-help").querySelector(".weights-scroll").focus();
    } else if (state.task.type === "character") {
      const body = $("character-table-body");
      const scroller = body.closest(".practice-table-scroll");
      const row = body.children[64];
      scroller.scrollTop += row.getBoundingClientRect().top - scroller.getBoundingClientRect().top
        - scroller.clientTop - $("character-table-head").getBoundingClientRect().height;
    }
  }

  function init() {
    fillDifficultySelect($("task-difficulty"));
    try {
      state.store = P.createProgressStore(window.localStorage);
    } catch (error) {
      $("overview-view").hidden = true;
      $("task-view").hidden = true;
      showError(error instanceof Error ? error.message : "Der Lernbereich konnte nicht geladen werden.");
      return;
    }
    routeFromUrl();

    $("task-difficulty").addEventListener("change", () => withErrorReporting(() => {
      createNextTask($("task-difficulty").value);
    }));
    $("new-task").addEventListener("click", () => withErrorReporting(createNextTask));
    $("answer-form").addEventListener("submit", event => withErrorReporting(() => submitAnswer(event)));
    $("color-sliders").addEventListener("input", updateColorHelper);
    $("color-picker-control").addEventListener("input", updateColorPicker);
    $("color-picker-palette").addEventListener("pointerdown", event => {
      if ($("color-picker-control").disabled || event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      choosePaletteColor(event);
    });
    $("color-picker-palette").addEventListener("pointermove", event => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) choosePaletteColor(event);
    });
    $("visualizer-link").addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      try {
        updateTaskUrl(P.createNextTask(state.task, state.nextLevel), true);
      } catch (error) {
        event.preventDefault();
        showError(error instanceof Error ? error.message : "Die nächste Aufgabe konnte nicht erstellt werden.");
      }
    });
    $("reset-progress").addEventListener("click", () => withErrorReporting(() => {
      if (!window.confirm("Möchtest du den gesamten Lernstand in diesem Browser zurücksetzen?")) return;
      state.store.reset();
      state.resetNotices.clear();
      updateOverview();
    }));
    $("helper-panel").querySelector("summary").addEventListener("click", event => {
      event.preventDefault();
      if ($("helper-panel").open) {
        $("helper-panel").open = false;
        if (state.calculator) state.calculator.close();
      } else {
        withErrorReporting(openHelper);
      }
    });
    window.addEventListener("popstate", () => withErrorReporting(routeFromUrl));
    window.addEventListener("pageshow", event => {
      if (event.persisted || new URLSearchParams(window.location.search).has("exercise")) withErrorReporting(routeFromUrl);
    });
  }

  init();
})();
