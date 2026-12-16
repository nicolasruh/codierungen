(function (root) {
  "use strict";

  const Decoder = root.BitDecoder || (typeof require === "function" ? require("./decoder.js") : null);
  const LEVELS = { easy: "Leicht", medium: "Mittel", hard: "Schwer", hard1: "Schwer+", hard2: "Schwer++", hard3: "Schwer+++", final: "Schwer ☠" };
  const RANKS = ["Novize", "Padawan", "Jedi", "Obi Wan Kenobi", "Yoda", "Luke Skywalker", "Darth Vader"];
  const AREAS = {
    numbers: { label: "Binärzahlen", step: 5, exercises: ["binary-to-decimal", "decimal-to-binary"] },
    numberSystems: { label: "Weitere Zahlensysteme", step: 3, exercises: ["decimal-hex", "base-conversion"] },
    color: { label: "Farbe", step: 3, exercises: ["bits-to-color", "color-to-bits"] },
    character: { label: "Zeichen", step: 3, exercises: ["bits-to-character", "character-to-bits"] }
  };
  const EXERCISES = {
    "binary-to-decimal": { area: "numbers", type: "integer", label: "Binär → Dezimal", direction: "forward" },
    "decimal-to-binary": { area: "numbers", type: "integer", label: "Dezimal → Binär", direction: "reverse" },
    "decimal-hex": { area: "numberSystems", type: "radix", label: "Dezimal ↔ Hexadezimal", direction: "mixed" },
    "base-conversion": { area: "numberSystems", type: "radix", label: "Dezimal ↔ Basis n", direction: "mixed" },
    "bits-to-color": { area: "color", type: "color", label: "Bits → Farbe", direction: "forward" },
    "color-to-bits": { area: "color", type: "color", label: "Farbe → Bits", direction: "reverse" },
    "bits-to-character": { area: "character", type: "character", label: "Bits → Zeichen", direction: "forward" },
    "character-to-bits": { area: "character", type: "character", label: "Zeichen → Bits", direction: "reverse" }
  };
  const LEGACY_MILESTONES = [5, 10, 15, 20, 30, 40];
  const STORAGE_KEY = "bit-fuer-bit.practice.v2";
  const STARTER_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const WINDOWS_1252_CHARACTERS = "ÄÖÜäöüß€";
  const GERMAN_LETTERS = `${STARTER_CHARACTERS}abcdefghijklmnopqrstuvwxyzÄÖÜäöüß`;
  const ALPHANUMERIC_CHARACTERS = `${STARTER_CHARACTERS}abcdefghijklmnopqrstuvwxyz0123456789`;
  const COMMON_CHARACTERS = `${GERMAN_LETTERS}0123456789.,;:!?'"()-+*/=<>@#$%&€§`;
  const LEVEL_INDEX = Object.fromEntries(Object.keys(LEVELS).map((level, index) => [level, index]));

  function baseLevel(level) {
    return LEVEL_INDEX[level] >= 2 ? "hard" : level;
  }

  function randomSeed() {
    const values = new Uint32Array(1);
    if (root.crypto && typeof root.crypto.getRandomValues === "function") {
      root.crypto.getRandomValues(values);
      return values[0];
    }
    return Math.floor(Math.random() * 0x100000000);
  }

  function normalizeSeed(seed) {
    if (seed === undefined || seed === null || seed === "") return randomSeed();
    if (typeof seed === "number" && Number.isInteger(seed) && seed >= 0 && seed <= 0xFFFFFFFF) return seed;
    if (typeof seed === "string" && /^[\da-f]{1,8}$/i.test(seed)) return Number.parseInt(seed, 16);
    throw new RangeError("Der Aufgaben-Schlüssel muss eine 32-Bit-Hexzahl sein.");
  }

  function seededRandom(seed) {
    let state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
    };
  }

  function randomInteger(random, maximum) {
    return Math.floor(random() * maximum);
  }

  function randomBits(random, length) {
    return Array.from({ length }, () => random() < 0.5 ? "0" : "1").join("");
  }

  function shuffle(random, values) {
    const result = values.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const other = randomInteger(random, index + 1);
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function assertSelection(exercise, level) {
    if (!Object.hasOwn(EXERCISES, exercise)) throw new RangeError("Unbekannte Aufgabenstellung.");
    if (!Object.hasOwn(LEVELS, level)) throw new RangeError("Unbekannter Schwierigkeitsgrad.");
  }

  function createTask(exercise, level, seedValue, format = EXERCISES[exercise]?.type === "character" ? 7 : exercise === "base-conversion" ? 6 : exercise === "binary-to-decimal" ? 5 : EXERCISES[exercise]?.type === "color" ? 4 : 3) {
    assertSelection(exercise, level);
    if (![1, 2, 3, 4, 5, 6, 7].includes(format) ||
        (format === 5 && !["binary-to-decimal", "base-conversion"].includes(exercise)) ||
        (format === 6 && exercise !== "base-conversion") ||
        (format === 7 && EXERCISES[exercise].type !== "character")) {
      throw new RangeError("Unbekanntes Aufgabenformat.");
    }
    if (!Decoder) throw new Error("Das Decodiermodul ist nicht geladen.");
    const definition = EXERCISES[exercise];
    const difficulty = baseLevel(level);
    const seed = normalizeSeed(seedValue);
    const random = seededRandom(seed);
    const direction = definition.direction;
    const versionSuffix = definition.type === "color" && format === 4 ? ":v4"
      : definition.type === "character" && format === 7 && difficulty !== "medium" ? ":v7"
      : definition.type === "character" && format >= 3 ? ":v3"
      : exercise === "binary-to-decimal" && difficulty === "hard" && format === 5 ? ":v5"
      : exercise === "base-conversion" && format >= 5 ? `:v${format}`
      : exercise === "decimal-to-binary" && difficulty === "hard" && format >= 2 ? ":v2" : "";
    const common = {
      id: `${exercise}:${level}:${seed.toString(16).padStart(8, "0")}${versionSuffix}`,
      seed: seed.toString(16).padStart(8, "0"),
      exercise,
      area: definition.area,
      type: definition.type,
      label: definition.label,
      direction,
      level,
      format
    };

    if (definition.type === "integer") {
      const tenBitHard = direction === "reverse" ? format >= 2 : format === 5;
      const bitCount = { easy: 4, medium: 8, hard: tenBitHard ? 10 : 16 }[difficulty];
      const bits = randomBits(random, bitCount);
      const value = Decoder.unsigned(bits).toString(10);
      const sourceValue = direction === "forward" ? bits : value;
      const sourceLabel = direction === "forward" ? "Bitfolge" : "Dezimalzahl";
      return direction === "forward"
        ? { ...common, bits, bitCount, value, sourceValue, sourceLabel, inputKind: "number", expected: value }
        : { ...common, bits, bitCount, value, sourceValue, sourceLabel, inputKind: "bits", expected: bits };
    }

    if (definition.type === "radix") {
      const hexadecimal = exercise === "decimal-hex";
      const width = { easy: 1, medium: 2, hard: 3 }[difficulty];
      const magnitudeBase = hexadecimal ? 16 : 10;
      const minimum = width === 1 ? 0 : magnitudeBase ** (width - 1);
      const maximum = magnitudeBase ** width - 1;
      const value = minimum + randomInteger(random, maximum - minimum + 1);
      let sourceBase;
      let targetBase;
      if (hexadecimal) {
        sourceBase = randomInteger(random, 2) === 0 ? 10 : 16;
        targetBase = sourceBase === 10 ? 16 : 10;
      } else if (format >= 5) {
        const minimumBase = format === 5 ? 2 : 3;
        const base = minimumBase + randomInteger(random, 9 - minimumBase);
        sourceBase = randomInteger(random, 2) === 0 ? 10 : base;
        targetBase = sourceBase === 10 ? base : 10;
      } else {
        sourceBase = 2 + randomInteger(random, 7);
        targetBase = 2 + randomInteger(random, 6);
        if (targetBase >= sourceBase) targetBase += 1;
      }
      return {
        ...common, value: String(value), sourceBase, targetBase,
        sourceValue: value.toString(sourceBase).toUpperCase(),
        inputKind: "radix", expected: value.toString(targetBase).toUpperCase()
      };
    }

    if (definition.type === "character") {
      const charset = format >= 3 || difficulty === "hard" ? "de" : "ascii";
      const characters = format === 7 ? (difficulty === "medium" ? COMMON_CHARACTERS : ALPHANUMERIC_CHARACTERS)
        : format >= 3 ? (difficulty === "easy" ? GERMAN_LETTERS : COMMON_CHARACTERS)
        : difficulty === "easy" ? STARTER_CHARACTERS
          : difficulty === "medium" ? Array.from({ length: 94 }, (_, index) => String.fromCharCode(index + 33)).join("")
            : WINDOWS_1252_CHARACTERS;
      const table = Decoder.characterTable(charset);
      const entries = Array.from(characters, character => {
        const entry = table.find(candidate => candidate.character === character && candidate.assigned);
        if (!entry) throw new Error(`Zeichen ${character} fehlt in der ${charset}-Tabelle.`);
        return entry;
      });
      const entry = entries[randomInteger(random, entries.length)];
      const bits = entry.index.toString(2).padStart(8, "0");
      const encodingLabel = charset === "de" ? "ASCII (Windows-1252-Variante mit Umlauten)" : "ASCII";
      const sourceValue = direction === "forward" ? bits : entry.label;
      const sourceLabel = direction === "forward" ? "Bitfolge" : "Zeichen";
      return direction === "forward"
        ? { ...common, bits, character: entry.character, characterLabel: entry.label, charset, encodingLabel,
          sourceValue, sourceLabel, inputKind: "character", expected: entry.character }
        : { ...common, bits, character: entry.character, characterLabel: entry.label, charset, encodingLabel,
          sourceValue, sourceLabel, inputKind: "bits", expected: bits };
    }

    const bitCount = format === 4 ? 24 : { easy: 3, medium: 12, hard: 24 }[difficulty];
    const bits = randomBits(random, bitCount);
    const color = Decoder.decodeColor(bits, "rgb");
    if (format === 4) {
      const hexadecimal = difficulty !== "hard";
      return {
        ...common, bits, bitCount, color,
        sourceValue: direction === "forward" ? (hexadecimal ? color.hex : bits) : color.hex,
        sourceLabel: direction === "forward" ? (hexadecimal ? "Hexcode" : "Bitfolge") : "RGB-Farbe",
        inputKind: direction === "forward" ? "picker" : hexadecimal ? "hex" : "bits",
        expected: direction === "forward" || hexadecimal ? color.hex : bits
      };
    }
    let options = null;
    if (direction === "forward") {
      const choices = [{ hex: color.hex, css: color.css }];
      let attempts = 0;
      while (choices.length < 4 && attempts < 64) {
        attempts += 1;
        const candidate = Decoder.decodeColor(randomBits(random, bitCount), "rgb");
        if (!choices.some(choice => choice.hex === candidate.hex)) choices.push({ hex: candidate.hex, css: candidate.css });
      }
      if (choices.length < 4) {
        const totalValues = 2 ** bitCount;
        const startingValue = Number(Decoder.unsigned(bits));
        for (let offset = 1; choices.length < 4; offset += 1) {
          const value = (startingValue + offset) % totalValues;
          const candidateBits = value.toString(2).padStart(bitCount, "0");
          const candidate = Decoder.decodeColor(candidateBits, "rgb");
          if (!choices.some(choice => choice.hex === candidate.hex)) choices.push({ hex: candidate.hex, css: candidate.css });
        }
      }
      options = shuffle(random, choices);
    }
    const sourceValue = direction === "forward" ? bits : color.hex;
    const sourceLabel = direction === "forward" ? "Bitfolge" : "RGB-Farbe";
    return direction === "forward"
      ? { ...common, bits, bitCount, color, options, sourceValue, sourceLabel, inputKind: "color", expected: color.hex }
      : { ...common, bits, bitCount, color, sourceValue, sourceLabel, inputKind: "bits", expected: bits };
  }

  function createNextTask(previous, level, seedValue) {
    if (!previous || !Object.hasOwn(EXERCISES, previous.exercise)) throw new TypeError("Eine gültige vorherige Aufgabe ist erforderlich.");
    const seed = normalizeSeed(seedValue);
    for (let offset = 0; offset < 256; offset += 1) {
      const next = createTask(previous.exercise, level, (seed + offset) >>> 0);
      const sameValue = ["integer", "radix"].includes(next.type) ? next.value === previous.value
        : next.type === "character" ? next.character === previous.character
          : next.color.hex === previous.color.hex;
      if (!sameValue) return next;
    }
    throw new Error("Es konnte keine neue Aufgabe mit anderem Wert erzeugt werden.");
  }

  function invalidBaseDigit(task, answer) {
    const base = task.inputKind === "radix" ? task.targetBase
      : task.inputKind === "bits" ? 2 : task.inputKind === "hex" ? 16
        : task.inputKind === "number" ? 10 : null;
    if (base === null) return null;
    const digit = [...answer.toUpperCase()].find(character =>
      /^[0-9A-Z]$/.test(character) && Number.parseInt(character, 36) >= base);
    return digit ? { digit, base } : null;
  }

  function placeValues(base, length) {
    if (!Number.isInteger(base) || base < 2 || base > 36 || !Number.isSafeInteger(length) || length < 1) {
      throw new RangeError("Ungültige Basis oder Anzahl Stellen.");
    }
    return Array.from({ length }, (_, index) => {
      const exponent = length - index - 1;
      return { exponent, value: (BigInt(base) ** BigInt(exponent)).toString() };
    });
  }

  function hsvToHex(hue, saturation, brightness) {
    if (![hue, saturation, brightness].every(Number.isFinite) || hue < 0 || hue > 360 ||
        saturation < 0 || saturation > 100 || brightness < 0 || brightness > 100) {
      throw new RangeError("Ungültige Farbwerte.");
    }
    const h = (hue % 360) / 60;
    const s = saturation / 100;
    const v = brightness / 100;
    const chroma = v * s;
    const secondary = chroma * (1 - Math.abs(h % 2 - 1));
    const sectors = [[chroma, secondary, 0], [secondary, chroma, 0], [0, chroma, secondary],
      [0, secondary, chroma], [secondary, 0, chroma], [chroma, 0, secondary]];
    return `#${sectors[Math.floor(h)].map(channel =>
      Math.round((channel + v - chroma) * 255).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  }

  function evaluateColorAnswer(task, answer) {
    if (!task || task.type !== "color" || task.format !== 4 || typeof answer !== "string") {
      throw new TypeError("Eine aktuelle Farbaufgabe und eine Antwort sind erforderlich.");
    }
    const input = answer.trim();
    let hex;
    if (task.inputKind === "bits") {
      if (!/^[01]{24}$/.test(input)) return null;
      hex = `#${Number.parseInt(input, 2).toString(16).padStart(6, "0").toUpperCase()}`;
    } else {
      if (!/^#?[0-9a-f]{6}$/i.test(input)) return null;
      hex = `#${input.replace(/^#/, "").toUpperCase()}`;
    }
    const rgb = [1, 3, 5].map(index => Number.parseInt(hex.slice(index, index + 2), 16));
    const differences = rgb.map((value, index) => Math.abs(value - task.color.rgb[index]));
    const maximum = { easy: 50, medium: 29, hard: 14 }[baseLevel(task.level)];
    return { hex, rgb, differences, maximum, correct: differences.every(difference => difference <= maximum) };
  }

  function checkAnswer(task, answer) {
    if (!task || typeof answer !== "string") return false;
    if (task.type === "color" && task.format === 4) {
      const result = evaluateColorAnswer(task, answer);
      return result !== null && result.correct;
    }
    if (task.inputKind === "radix") {
      const digits = answer.trim().toUpperCase();
      if (!/^[0-9A-F]+$/.test(digits) ||
          [...digits].some(digit => Number.parseInt(digit, 16) >= task.targetBase)) return false;
      return Number.parseInt(digits, task.targetBase) === Number(task.value);
    }
    if (task.inputKind === "number") {
      const parsed = Decoder.parseAnswer(answer, 10);
      return parsed !== null && parsed.toString(10) === task.expected;
    }
    if (task.inputKind === "bits") return /^[01]+$/.test(answer.trim()) && answer.trim() === task.expected;
    if (task.inputKind === "character") return answer === task.expected;
    if (task.inputKind === "color") return answer.toUpperCase() === task.expected;
    return false;
  }

  function rankIndex(points, area = "numbers") {
    if (!Number.isFinite(points) || points < 0) throw new RangeError("Der Punktestand muss eine nichtnegative Zahl sein.");
    if (!Object.hasOwn(AREAS, area)) throw new RangeError("Unbekannter Übungsbereich.");
    const tolerance = Number.EPSILON * Math.max(1, points) * 4;
    return Math.min(RANKS.length - 1, Math.floor((points + tolerance) / AREAS[area].step));
  }

  function recommendedDifficulty(points, area = "numbers") {
    return Object.keys(LEVELS)[rankIndex(points, area)];
  }

  function timerState(level, elapsed) {
    const grace = { hard1: 12000, hard2: 8000, hard3: 8000, final: 4000 }[level];
    if (!grace) return null;
    if (!Number.isFinite(elapsed) || elapsed < 0) throw new RangeError("Ungültige Zeit.");
    const duration = level === "final" ? grace : grace * 2;
    const expired = elapsed >= duration;
    const reduction = level === "final" || elapsed < grace ? 0
      : Math.min(10, Math.floor((elapsed - grace) * 10 / grace));
    return { grace, duration, remaining: Math.max(0, duration - elapsed), pressure: elapsed >= grace, expired,
      multiplier: expired ? 0 : (10 - reduction) / 10 };
  }

  function projectPoints(points, level, wrongAttempts = 0, helperUsed = false, area = "numbers") {
    if (!Object.hasOwn(LEVELS, level)) throw new RangeError("Unbekannter Schwierigkeitsgrad.");
    if (!Number.isInteger(wrongAttempts) || wrongAttempts < 0) throw new RangeError("Die Zahl falscher Versuche ist ungültig.");
    const recommended = recommendedDifficulty(points, area);
    const levelGap = Math.max(0, LEVEL_INDEX[recommended] - LEVEL_INDEX[level]);
    const penaltyCount = levelGap + wrongAttempts + (helperUsed ? 1 : 0);
    return {
      recommendedDifficulty: recommended,
      levelGap,
      multiplier: 0.5 ** penaltyCount,
      pointsAwarded: 0.5 ** penaltyCount
    };
  }

  function createProgressStore(storage, key = STORAGE_KEY) {
    if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
      throw new TypeError("Ein verfügbarer localStorage ist erforderlich.");
    }
    let data;
    try {
      const stored = storage.getItem(key);
      data = stored === null ? null : JSON.parse(stored);
    } catch (error) {
      throw new Error("Der lokale Lernstand konnte nicht gelesen werden.", { cause: error });
    }
    const migrating = data !== null && data.progression === undefined;
    if (data === null) {
      data = { version: 2, progression: 1, tasks: {}, pendingMilestones: {}, heldAreas: [] };
    } else if (data.version !== 2 || !data.tasks || typeof data.tasks !== "object" || Array.isArray(data.tasks)) {
      throw new Error("Der gespeicherte Lernstand hat ein ungültiges Format. Bitte setze ihn zurück.");
    }
    if (data.pendingMilestones === undefined) data.pendingMilestones = {};
    if (!data.pendingMilestones || typeof data.pendingMilestones !== "object" || Array.isArray(data.pendingMilestones) ||
        Object.entries(data.pendingMilestones).some(([area, milestones]) =>
          !Object.hasOwn(AREAS, area) || !Array.isArray(milestones) ||
          milestones.some(milestone => migrating ? !LEGACY_MILESTONES.includes(milestone)
            : !Number.isInteger(milestone) || milestone < 1 || milestone >= RANKS.length))) {
      throw new Error("Der gespeicherte Lernstand hat ein ungültiges Format. Bitte setze ihn zurück.");
    }
    if (!migrating && (data.progression !== 1 || !Array.isArray(data.heldAreas) ||
        data.heldAreas.some(area => !Object.hasOwn(AREAS, area)))) {
      throw new Error("Der gespeicherte Lernstand hat ein ungültiges Format. Bitte setze ihn zurück.");
    }
    for (const record of Object.values(data.tasks)) {
      if (!record || !Object.hasOwn(AREAS, record.area) || !Object.hasOwn(EXERCISES, record.exercise) ||
          EXERCISES[record.exercise].area !== record.area || !Number.isInteger(record.attempts) || record.attempts < 0 ||
          !Number.isInteger(record.wrongAttempts) || record.wrongAttempts < 0 ||
          typeof record.calculatorUsed !== "boolean" || typeof record.solved !== "boolean" ||
          (record.autoUpgrade !== undefined && !Object.hasOwn(LEVELS, record.autoUpgrade)) ||
          (record.timedStartedAt !== undefined && (!Number.isFinite(record.timedStartedAt) || record.timedStartedAt < 0)) ||
          (record.expired !== undefined && typeof record.expired !== "boolean") ||
          !Number.isFinite(record.points) || record.points < 0 || record.points > 1) {
        throw new Error("Der gespeicherte Lernstand hat ein ungültiges Format. Bitte setze ihn zurück.");
      }
    }

    function save() {
      try {
        storage.setItem(key, JSON.stringify(data));
      } catch (error) {
        throw new Error("Der Lernstand konnte nicht gespeichert werden. Prüfe den verfügbaren Browserspeicher.", { cause: error });
      }
    }

    function records(scope) {
      return Object.values(data.tasks).filter(record => !scope || record.area === scope || record.exercise === scope);
    }

    function summary(scope) {
      let points = 0;
      let correction = 0;
      for (const record of records(scope)) {
        const adjusted = record.points - correction;
        const next = points + adjusted;
        correction = (next - points) - adjusted;
        points = next;
      }
      return { points };
    }

    if (migrating) {
      data.heldAreas = Object.keys(AREAS).filter(area =>
        AREAS[area].exercises.every(exercise => rankIndex(summary(exercise).points, area) === RANKS.length - 1));
      for (const [area, milestones] of Object.entries(data.pendingMilestones)) {
        const tier = Math.min(...AREAS[area].exercises.map(exercise => rankIndex(summary(exercise).points, area)));
        data.pendingMilestones[area] = milestones.map(value => LEGACY_MILESTONES.indexOf(value) + 1)
          .filter(value => value <= tier && !(value === RANKS.length - 1 && data.heldAreas.includes(area)));
      }
      data.progression = 1;
      save();
    }

    function getProgress(task) {
      const record = data.tasks[task.id];
      const points = summary(task.exercise).points;
      const wrongAttempts = record ? record.wrongAttempts : 0;
      const helperUsed = record ? record.calculatorUsed : false;
      return {
        points,
        wrongAttempts,
        helperUsed,
        ...projectPoints(points, task.level, wrongAttempts, helperUsed, task.area)
      };
    }

    function areaMilestone(area) {
      if (!Object.hasOwn(AREAS, area)) throw new RangeError("Unbekannter Übungsbereich.");
      return Math.min(...AREAS[area].exercises.map(exercise => rankIndex(summary(exercise).points, area)));
    }

    function areaIsSecure(area) {
      return areaMilestone(area) >= 2;
    }

    function getRecord(id) {
      return data.tasks[id] || null;
    }

    function ensureRecord(task) {
      if (!task || !Object.hasOwn(EXERCISES, task.exercise) || !Object.hasOwn(LEVELS, task.level) ||
          task.area !== EXERCISES[task.exercise].area) {
        throw new TypeError("Eine gültige Aufgabenstellung ist erforderlich.");
      }
      if (!data.tasks[task.id]) {
        data.tasks[task.id] = {
          area: task.area,
          exercise: task.exercise,
          level: task.level,
          attempts: 0,
          wrongAttempts: 0,
          calculatorUsed: false,
          solved: false,
          points: 0
        };
      }
      return data.tasks[task.id];
    }

    return {
      summary,
      getRecord,
      getProgress,
      areaMilestone,
      areaIsSecure,
      pendingMilestones() {
        return Object.fromEntries(Object.entries(data.pendingMilestones).map(([area, values]) => [area, values.slice()]));
      },
      areaHeld(area) {
        return data.heldAreas.includes(area);
      },
      requestAreaReset(area) {
        if (areaMilestone(area) !== RANKS.length - 1 ||
            data.pendingMilestones[area]?.includes(RANKS.length - 1)) {
          throw new Error("Für diesen Bereich steht kein Neustart aus.");
        }
        data.heldAreas = data.heldAreas.filter(value => value !== area);
        data.pendingMilestones[area] = [...(data.pendingMilestones[area] || []), RANKS.length - 1];
        save();
      },
      acknowledgeMilestone(area, tier) {
        const pending = data.pendingMilestones[area];
        if (!pending || pending[0] !== tier) throw new Error("Die Stufenanimation ist nicht vorgemerkt.");
        pending.shift();
        if (!pending.length) delete data.pendingMilestones[area];
        if (tier === RANKS.length - 1) {
          for (const [id, record] of Object.entries(data.tasks)) {
            if (record.area === area) delete data.tasks[id];
          }
          delete data.pendingMilestones[area];
          data.heldAreas = data.heldAreas.filter(value => value !== area);
        }
        save();
      },
      startTimedTask(task, now = Date.now()) {
        if (!timerState(task.level, 0) || !Number.isFinite(now) || now < 0) throw new TypeError("Ungültige Zeitaufgabe.");
        const record = ensureRecord(task);
        if (!record.solved && record.timedStartedAt === undefined) {
          record.timedStartedAt = now;
          save();
        }
        return record.timedStartedAt;
      },
      expireTimedTask(task) {
        if (!timerState(task.level, 0)) throw new TypeError("Ungültige Zeitaufgabe.");
        const record = ensureRecord(task);
        if (!record.solved) {
          record.solved = true;
          record.expired = true;
          record.points = 0;
          save();
        }
        return getProgress(task);
      },
      markHelperUsed(task) {
        if (timerState(task.level, 0)) throw new Error("Für diese Schwierigkeit gibt es kein Hilfsmittel.");
        const record = ensureRecord(task);
        if (!record.calculatorUsed && !record.solved) {
          record.calculatorUsed = true;
          save();
        }
        return getProgress(task);
      },
      attempt(task, correct, now = Date.now()) {
        if (typeof correct !== "boolean") throw new TypeError("Das Prüfergebnis muss boolesch sein.");
        const record = ensureRecord(task);
        if (record.solved) {
          return { solved: true, alreadySolved: true, areaSecured: false, ...getProgress(task), pointsAwarded: 0 };
        }
        if (timerState(task.level, 0) && record.timedStartedAt === undefined) {
          throw new Error("Die Zeitmessung wurde nicht gestartet.");
        }
        const timed = timerState(task.level, Math.max(0, now - record.timedStartedAt));
        if (timed?.expired) {
          record.solved = true;
          record.expired = true;
          save();
          return { solved: false, expired: true, ...getProgress(task), pointsAwarded: 0 };
        }
        const milestoneBefore = areaMilestone(task.area);
        const progressBefore = getProgress(task);
        record.attempts += 1;
        if (!correct) {
          record.wrongAttempts += 1;
          save();
          return {
            solved: false,
            alreadySolved: false,
            pointsAwarded: 0,
            areaSecured: false,
            ...getProgress(task)
          };
        }
        record.solved = true;
        record.points = progressBefore.pointsAwarded * (timed ? timed.multiplier : 1);
        const recommendedAfter = recommendedDifficulty(summary(task.exercise).points, task.area);
        if (recommendedAfter !== progressBefore.recommendedDifficulty &&
            LEVEL_INDEX[task.level] < LEVEL_INDEX[recommendedAfter]) {
          record.autoUpgrade = recommendedAfter;
        }
        const milestoneAfter = areaMilestone(task.area);
        const areaSecured = milestoneBefore < 2 && milestoneAfter >= 2;
        if (milestoneAfter > milestoneBefore) {
          if (!data.pendingMilestones[task.area]) data.pendingMilestones[task.area] = [];
          for (let tier = milestoneBefore + 1; tier <= milestoneAfter; tier += 1) {
            data.pendingMilestones[task.area].push(tier);
          }
        }
        save();
        return {
          solved: true,
          alreadySolved: false,
          areaSecured,
          autoUpgrade: record.autoUpgrade,
          exerciseMilestone: rankIndex(progressBefore.points + record.points, task.area) > rankIndex(progressBefore.points, task.area)
            ? rankIndex(progressBefore.points + record.points, task.area) * AREAS[task.area].step : 0,
          ...getProgress(task),
          pointsAwarded: record.points
        };
      },
      reset() {
        data = { version: 2, progression: 1, tasks: {}, pendingMilestones: {}, heldAreas: [] };
        save();
      }
    };
  }

  const api = {
    LEVELS, RANKS, AREAS, EXERCISES, STORAGE_KEY, baseLevel, rankIndex, timerState,
    createTask, createNextTask, invalidBaseDigit, placeValues, hsvToHex, checkAnswer, evaluateColorAnswer, recommendedDifficulty, projectPoints, createProgressStore
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BitPractice = api;
})(globalThis);
