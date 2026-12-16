"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("./practice.js");

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    }
  };
}

function task(id, exercise, level = "easy") {
  return {
    id,
    exercise,
    area: P.EXERCISES[exercise].area,
    level
  };
}

function solveForFullPoints(store, id, exercise) {
  const area = P.EXERCISES[exercise].area;
  const current = task(id, exercise, P.recommendedDifficulty(store.summary(exercise).points, area));
  if (P.timerState(current.level, 0)) store.startTimedTask(current, 1000);
  return store.attempt(current, true, 1000);
}

test("provides reproducible exercises at all difficulty levels", () => {
  assert.deepEqual(Object.keys(P.EXERCISES), [
    "binary-to-decimal",
    "decimal-to-binary",
    "decimal-hex",
    "base-conversion",
    "bits-to-color",
    "color-to-bits",
    "bits-to-character",
    "character-to-bits"
  ]);
  for (const exercise of Object.keys(P.EXERCISES)) {
    for (const level of Object.keys(P.LEVELS)) {
      const first = P.createTask(exercise, level, "c0ffee");
      const repeated = P.createTask(exercise, level, "c0ffee");
      assert.deepEqual(first, repeated);
      assert.equal(P.checkAnswer(first, first.expected), true);
      assert.equal(P.checkAnswer(first, `${first.expected}x`), false);
      assert.equal(first.area, P.EXERCISES[exercise].area);
      assert.equal(first.direction, P.EXERCISES[exercise].direction);
    }
  }
});

test("uses per-direction thresholds and halves points for each missing difficulty level", () => {
  assert.equal(P.recommendedDifficulty(4.99), "easy");
  assert.equal(P.recommendedDifficulty(5), "medium");
  assert.equal(P.recommendedDifficulty(10), "hard");
  assert.equal(P.projectPoints(0, "easy").pointsAwarded, 1);
  assert.equal(P.projectPoints(5, "easy").pointsAwarded, 0.5);
  assert.equal(P.projectPoints(10, "easy").pointsAwarded, 0.25);
  assert.equal(P.projectPoints(10, "medium").pointsAwarded, 0.5);
  assert.equal(P.projectPoints(10, "hard").pointsAwarded, 1);
  assert.throws(() => P.recommendedDifficulty(-1), RangeError);
  assert.throws(() => P.projectPoints(0, "unknown"), RangeError);
});

test("rank thresholds and recommended difficulty follow each area's point interval", () => {
  for (const [area, step] of [["numbers", 5], ["numberSystems", 3], ["color", 3], ["character", 3]]) {
    for (let tier = 1; tier < P.RANKS.length; tier += 1) {
      assert.equal(P.rankIndex(tier * step - 0.001, area), tier - 1);
      assert.equal(P.rankIndex(tier * step, area), tier);
      assert.equal(P.recommendedDifficulty(tier * step, area), Object.keys(P.LEVELS)[tier]);
    }
    assert.equal(P.rankIndex(1000, area), 6);
    assert.equal(P.projectPoints(step * 6, "easy", 0, false, area).pointsAwarded, 1 / 64);
  }
  assert.equal(P.rankIndex(Array(30).fill(0.1).reduce((sum, points) => sum + points, 0), "color"), 1);
});

test("timed difficulty phases enforce the exact linear reduction and expiration boundaries", () => {
  for (const [level, grace] of [["hard1", 12000], ["hard2", 8000], ["hard3", 8000]]) {
    assert.equal(P.timerState(level, grace - 1).multiplier, 1);
    assert.equal(P.timerState(level, grace).multiplier, 1);
    for (let step = 1; step < 10; step += 1) {
      assert.equal(P.timerState(level, grace + grace * step / 10).multiplier, (10 - step) / 10);
    }
    assert.equal(P.timerState(level, grace * 2 - 1).multiplier, 0.1);
    assert.equal(P.timerState(level, grace * 2).expired, true);
    assert.equal(P.timerState(level, grace * 2).multiplier, 0);
  }
  assert.equal(P.timerState("final", 3999).multiplier, 1);
  assert.equal(P.timerState("final", 4000).expired, true);
  assert.equal(P.timerState("hard", 0), null);
});

test("timed tasks persist their start and apply time penalties without permitting helper use or replay", () => {
  const storage = memoryStorage();
  let store = P.createProgressStore(storage);
  const current = task("timed", "binary-to-decimal", "hard1");
  assert.equal(store.startTimedTask(current, 1000), 1000);
  assert.throws(() => store.markHelperUsed(current), /kein Hilfsmittel/);
  store = P.createProgressStore(storage);
  assert.equal(store.startTimedTask(current, 2000), 1000);
  store.attempt(current, false, 2000);
  assert.equal(store.attempt(current, true, 14200).pointsAwarded, 0.45);
  assert.equal(P.createProgressStore(storage).getRecord(current.id).points, 0.45);

  const expired = task("expired", "binary-to-decimal", "hard2");
  store.startTimedTask(expired, 1000);
  const expiration = store.attempt(expired, true, 17000);
  assert.equal(expiration.expired, true);
  assert.equal(expiration.pointsAwarded, 0);
  const restored = P.createProgressStore(storage);
  assert.equal(restored.getRecord(expired.id).expired, true);
  assert.equal(restored.attempt(expired, true, 17001).pointsAwarded, 0);
});

test("Darth Vader resets only its area after the final animation is acknowledged", () => {
  const storage = memoryStorage();
  let store = P.createProgressStore(storage);
  solveForFullPoints(store, "other-area", "bits-to-color");
  for (const exercise of P.AREAS.numberSystems.exercises) {
    for (let index = 0; index < 18; index += 1) solveForFullPoints(store, `${exercise}-${index}`, exercise);
  }
  store = P.createProgressStore(storage);
  assert.equal(store.areaMilestone("numberSystems"), 6);
  assert.deepEqual(store.pendingMilestones().numberSystems, [1, 2, 3, 4, 5, 6]);
  for (let tier = 1; tier <= 5; tier += 1) store.acknowledgeMilestone("numberSystems", tier);
  assert.equal(P.createProgressStore(storage).summary("numberSystems").points, 36);
  store.acknowledgeMilestone("numberSystems", 6);
  const reloaded = P.createProgressStore(storage);
  assert.equal(reloaded.summary("numberSystems").points, 0);
  assert.equal(reloaded.summary("color").points, 1);
  assert.equal(reloaded.getRecord("decimal-hex-0"), null);
});

test("replaying Darth Vader queues a reset only for a maximum-rank area", () => {
  const records = {};
  for (const exercise of P.AREAS.color.exercises) {
    for (let index = 0; index < 18; index += 1) {
      records[`${exercise}-${index}`] = { area: "color", exercise, level: "hard", attempts: 1,
        wrongAttempts: 0, calculatorUsed: false, solved: true, points: 1 };
    }
  }
  const storage = memoryStorage({ [P.STORAGE_KEY]: JSON.stringify({
    version: 2, progression: 1, tasks: records, pendingMilestones: {}, heldAreas: []
  }) });
  const store = P.createProgressStore(storage);
  assert.throws(() => store.requestAreaReset("numbers"), /kein Neustart/);
  store.requestAreaReset("color");
  assert.throws(() => store.requestAreaReset("color"), /kein Neustart/);
  assert.equal(P.createProgressStore(storage).summary("color").points, 36);
  store.acknowledgeMilestone("color", 6);
  assert.equal(P.createProgressStore(storage).summary("color").points, 0);
});

test("migration preserves existing maximum-rank history until an explicit new round", () => {
  const records = {};
  for (const exercise of P.AREAS.color.exercises) {
    for (let index = 0; index < 18; index += 1) {
      records[`${exercise}-${index}`] = { area: "color", exercise, level: "hard", attempts: 1,
        wrongAttempts: 0, calculatorUsed: false, solved: true, points: 1 };
    }
  }
  const storage = memoryStorage({ [P.STORAGE_KEY]: JSON.stringify({ version: 2, tasks: records, pendingMilestones: { color: [40] } }) });
  let store = P.createProgressStore(storage);
  assert.equal(store.areaHeld("color"), true);
  assert.equal(store.summary("color").points, 36);
  assert.deepEqual(store.pendingMilestones().color, []);
  store = P.createProgressStore(storage);
  assert.equal(store.areaHeld("color"), true);
  store.requestAreaReset("color");
  store = P.createProgressStore(storage);
  assert.deepEqual(store.pendingMilestones().color, [6]);
  assert.equal(store.summary("color").points, 36);
  store.acknowledgeMilestone("color", 6);
  assert.equal(P.createProgressStore(storage).summary("color").points, 0);
});

test("counts each wrong attempt and displaying a helper as additional half-point penalties", () => {
  const store = P.createProgressStore(memoryStorage());
  const currentTask = task("penalties", "binary-to-decimal");

  assert.equal(store.attempt(currentTask, false).pointsAwarded, 0.5);
  assert.equal(store.attempt(currentTask, false).pointsAwarded, 0.25);
  assert.equal(store.markHelperUsed(currentTask).pointsAwarded, 0.125);
  assert.equal(store.markHelperUsed(currentTask).pointsAwarded, 0.125);
  const solved = store.attempt(currentTask, true);
  assert.equal(solved.pointsAwarded, 0.125);
  assert.equal(solved.points, 0.125);

  const repeated = store.attempt(currentTask, true);
  assert.equal(repeated.alreadySolved, true);
  assert.equal(repeated.pointsAwarded, 0);
  assert.equal(store.summary("binary-to-decimal").points, 0.125);
});

test("marks an area secure only after both directions reach ten points", () => {
  const store = P.createProgressStore(memoryStorage());

  for (let index = 0; index < 10; index += 1) {
    store.attempt(task(`forward-${index}`, "binary-to-decimal", "hard"), true);
  }
  assert.equal(store.areaIsSecure("numbers"), false);
  assert.equal(store.getProgress(task("next-forward", "binary-to-decimal", "medium")).recommendedDifficulty, "hard");

  for (let index = 0; index < 10; index += 1) {
    store.attempt(task(`reverse-${index}`, "decimal-to-binary", "hard"), true);
  }
  assert.equal(store.areaIsSecure("numbers"), true);
  assert.equal(store.summary("numbers").points, 20);
  assert.equal(store.areaIsSecure("color"), false);
});

test("queues the Padawan celebration only when both directions reach five points", () => {
  const storage = memoryStorage();
  const store = P.createProgressStore(storage);
  for (let index = 0; index < 5; index += 1) {
    store.attempt(task(`forward-${index}`, "binary-to-decimal", "hard"), true);
  }
  for (let index = 0; index < 4; index += 1) {
    store.attempt(task(`reverse-${index}`, "decimal-to-binary", "hard"), true);
  }
  assert.equal(store.areaMilestone("numbers"), 0);
  assert.deepEqual(store.pendingMilestones(), {});
  const result = store.attempt(task("reverse-fifth", "decimal-to-binary", "hard"), true);
  assert.equal(result.areaSecured, false);
  assert.equal(store.areaMilestone("numbers"), 1);
  assert.equal(store.areaIsSecure("numbers"), false);
  const restored = P.createProgressStore(storage);
  assert.deepEqual(restored.pendingMilestones(), { numbers: [1] });
  restored.acknowledgeMilestone("numbers", 1);
  assert.deepEqual(P.createProgressStore(storage).pendingMilestones(), {});
});

test("stores unseen area milestones across reloads and consumes them once on the overview", () => {
  const storage = memoryStorage();
  let store = P.createProgressStore(storage);
  for (let index = 0; index < 15; index += 1) {
    solveForFullPoints(store, `forward-${index}`, "binary-to-decimal");
  }
  for (let index = 0; index < 10; index += 1) {
    const result = store.attempt(task(`reverse-${index}`, "decimal-to-binary", "hard"), true);
    if (index === 9) assert.equal(result.areaSecured, true);
  }
  store = P.createProgressStore(storage);
  assert.deepEqual(store.pendingMilestones(), { numbers: [1, 2] });
  store.acknowledgeMilestone("numbers", 1);
  store.acknowledgeMilestone("numbers", 2);
  assert.deepEqual(P.createProgressStore(storage).pendingMilestones(), {});
  for (let index = 10; index < 15; index += 1) {
    solveForFullPoints(store, `reverse-${index}`, "decimal-to-binary");
  }
  assert.equal(store.areaMilestone("numbers"), 3);
  assert.deepEqual(P.createProgressStore(storage).pendingMilestones(), { numbers: [3] });
});

test("queues all area milestones reached before returning to the overview", () => {
  const storage = memoryStorage();
  const store = P.createProgressStore(storage);
  for (const exercise of P.AREAS.numbers.exercises) {
    for (let index = 0; index < 30; index += 1) {
      solveForFullPoints(store, `${exercise}-${index}`, exercise);
    }
  }
  assert.deepEqual(P.createProgressStore(storage).pendingMilestones(), { numbers: [1, 2, 3, 4, 5, 6] });
});

test("detects exercise milestone crossings, including fractional points", () => {
  const store = P.createProgressStore(memoryStorage());
  for (let index = 0; index < 4; index += 1) store.attempt(task(`task-${index}`, "binary-to-decimal"), true);
  const partial = task("partial", "binary-to-decimal");
  store.markHelperUsed(partial);
  assert.equal(store.attempt(partial, true).exerciseMilestone, 0);
  const crossing = task("crossing", "binary-to-decimal");
  store.markHelperUsed(crossing);
  assert.equal(store.attempt(crossing, true).exerciseMilestone, 5);
});

test("persists automatic difficulty upgrades when a solution crosses a threshold", () => {
  const storage = memoryStorage();
  const store = P.createProgressStore(storage);
  for (let index = 0; index < 4; index += 1) store.attempt(task(`first-${index}`, "binary-to-decimal"), true);
  const fifth = task("fifth", "binary-to-decimal");
  assert.equal(store.attempt(fifth, true).autoUpgrade, "medium");
  assert.equal(P.createProgressStore(storage).getRecord(fifth.id).autoUpgrade, "medium");
  for (let index = 0; index < 4; index += 1) store.attempt(task(`middle-${index}`, "binary-to-decimal", "medium"), true);
  const tenth = task("tenth", "binary-to-decimal", "medium");
  assert.equal(store.attempt(tenth, true).autoUpgrade, "hard");
  assert.equal(P.createProgressStore(storage).getRecord(tenth.id).autoUpgrade, "hard");
});

test("hard binary tasks use at most ten bits while legacy links retain their values", () => {
  for (const exercise of ["binary-to-decimal", "decimal-to-binary"]) {
    for (const level of ["hard", "hard1", "hard2", "hard3", "final"]) {
      const current = P.createTask(exercise, level, "deadbeef");
      assert.equal(current.bits.length, 10);
      const legacy = P.createTask(exercise, level, "deadbeef", 1);
      assert.equal(legacy.bits.length, 16);
      assert.notEqual(current.id, legacy.id);
    }
  }
  for (const format of [1, 2, 3, 4]) {
    const legacy = P.createTask("binary-to-decimal", "hard", "deadbeef", format);
    assert.equal(legacy.bits.length, 16);
    assert.notEqual(legacy.id, P.createTask("binary-to-decimal", "hard", "deadbeef").id);
    assert.deepEqual(P.createTask("binary-to-decimal", "hard", legacy.seed, format), legacy);
  }
  assert.throws(() => P.createTask("decimal-to-binary", "hard", "deadbeef", 5), RangeError);
});

test("new color tasks use 24-bit RGB and preserve legacy seeded tasks", () => {
  for (const exercise of ["bits-to-color", "color-to-bits"]) {
    for (const level of Object.keys(P.LEVELS)) {
      const current = P.createTask(exercise, level, "deadbeef");
      const legacy = P.createTask(exercise, level, "deadbeef", 3);
      assert.equal(current.format, 4);
      assert.equal(current.bits.length, 24);
      assert.equal(legacy.bitCount, { easy: 3, medium: 12, hard: 24 }[P.baseLevel(level)]);
      assert.notEqual(current.id, legacy.id);
      assert.deepEqual(P.createTask(exercise, level, current.seed, 4), current);
      assert.deepEqual(P.createTask(exercise, level, legacy.seed, 3), legacy);
      assert.equal(current.inputKind, exercise === "bits-to-color" ? "picker" : P.baseLevel(level) === "hard" ? "bits" : "hex");
    }
  }
});

test("color answers apply the exact per-channel tolerances in both directions", () => {
  for (const exercise of ["bits-to-color", "color-to-bits"]) {
    for (const [level, maximum] of [["easy", 50], ["medium", 29], ["hard", 14]]) {
      const current = P.createTask(exercise, level, "deadbeef");
      current.color = { hex: "#646464", rgb: [100, 100, 100] };
      const answer = rgb => {
        const hex = rgb.map(value => value.toString(16).padStart(2, "0")).join("");
        return current.inputKind === "bits" ? rgb.map(value => value.toString(2).padStart(8, "0")).join("") : `#${hex}`;
      };
      const within = answer([100 + maximum, 100 - maximum, 100]);
      const outside = answer([100, 100, 100 + maximum + 1]);
      assert.deepEqual(P.evaluateColorAnswer(current, within).differences, [maximum, maximum, 0]);
      assert.equal(P.checkAnswer(current, within), true, `${exercise} ${level}: boundary`);
      assert.equal(P.checkAnswer(current, outside), false, `${exercise} ${level}: over boundary`);
      for (let channel = 0; channel < 3; channel += 1) {
        const rgb = [100, 100, 100];
        rgb[channel] -= maximum + 1;
        assert.equal(P.checkAnswer(current, answer(rgb)), false, `${exercise} ${level}: channel ${channel}`);
      }
      assert.equal(P.evaluateColorAnswer(current, "not a color"), null);
      assert.equal(P.checkAnswer(current, "not a color"), false);
      if (current.inputKind === "hex") assert.equal(P.checkAnswer(current, "646464"), true);
      if (current.inputKind === "bits") assert.equal(P.checkAnswer(current, "0".repeat(23)), false);
    }
  }
});

test("the embedded color picker converts hue, saturation and brightness to RGB", () => {
  for (const [hue, saturation, brightness, hex] of [
    [0, 100, 100, "#FF0000"], [120, 100, 100, "#00FF00"], [240, 100, 100, "#0000FF"],
    [360, 100, 100, "#FF0000"], [60, 100, 100, "#FFFF00"],
    [180, 0, 50, "#808080"], [42, 100, 0, "#000000"], [0, 50, 100, "#FF8080"]
  ]) {
    assert.equal(P.hsvToHex(hue, saturation, brightness), hex);
  }
  assert.throws(() => P.hsvToHex(361, 50, 50), RangeError);
});

test("reports the first digit outside the answer's base without treating characters as numbers", () => {
  assert.deepEqual(P.invalidBaseDigit({ inputKind: "radix", targetBase: 7 }, "16A"), { digit: "A", base: 7 });
  assert.deepEqual(P.invalidBaseDigit({ inputKind: "bits" }, "0102"), { digit: "2", base: 2 });
  assert.deepEqual(P.invalidBaseDigit({ inputKind: "hex" }, "#FF00g0"), { digit: "G", base: 16 });
  assert.deepEqual(P.invalidBaseDigit({ inputKind: "number" }, "2A"), { digit: "A", base: 10 });
  assert.equal(P.invalidBaseDigit({ inputKind: "radix", targetBase: 16 }, "1aF"), null);
  assert.equal(P.invalidBaseDigit({ inputKind: "character" }, "G"), null);
});

test("place values run from the leftmost digit to the units in decimal", () => {
  assert.deepEqual(P.placeValues(2, 4), [
    { exponent: 3, value: "8" }, { exponent: 2, value: "4" },
    { exponent: 1, value: "2" }, { exponent: 0, value: "1" }
  ]);
  assert.deepEqual(P.placeValues(16, 3).map(place => place.value), ["256", "16", "1"]);
  assert.deepEqual(P.placeValues(7, 3).map(place => place.value), ["49", "7", "1"]);
  assert.deepEqual(P.placeValues(10, 1), [{ exponent: 0, value: "1" }]);
  assert.throws(() => P.placeValues(1, 3), RangeError);
});

test("number-system tasks generate the requested ranges and both decimal conversion directions", () => {
  for (const exercise of ["decimal-hex", "base-conversion"]) {
    for (const [level, width] of [["easy", 1], ["medium", 2], ["hard", 3]]) {
      const pairs = new Set();
      for (let seed = 0; seed < 1000; seed += 1) {
        const current = P.createTask(exercise, level, seed);
        const value = Number(current.value);
        const radix = exercise === "decimal-hex" ? 16 : 10;
        assert.ok(value >= (width === 1 ? 0 : radix ** (width - 1)));
        assert.ok(value < radix ** width);
        assert.equal(Number.parseInt(current.sourceValue, current.sourceBase), value);
        assert.equal(Number.parseInt(current.expected, current.targetBase), value);
        assert.notEqual(current.sourceBase, current.targetBase);
        if (exercise === "decimal-hex") {
          assert.ok([10, 16].includes(current.sourceBase));
          assert.ok([10, 16].includes(current.targetBase));
        } else {
          assert.ok(current.sourceBase === 10 && current.targetBase >= 3 && current.targetBase <= 8 ||
            current.targetBase === 10 && current.sourceBase >= 3 && current.sourceBase <= 8);
        }
        pairs.add(`${current.sourceBase}:${current.targetBase}`);
        assert.equal(P.checkAnswer(current, `0${current.expected.toLowerCase()}`), true);
        const invalidDigit = current.targetBase === 16 ? "G" : current.targetBase === 10 ? "A" : String(current.targetBase);
        assert.equal(P.checkAnswer(current, invalidDigit), false);
        assert.equal(P.checkAnswer(current, "-1"), false);
        assert.equal(P.checkAnswer(current, `${current.expected}.0`), false);
      }
      assert.equal(pairs.size, exercise === "decimal-hex" ? 2 : 12);
    }
  }
});

test("number-system links retain their value across format versions and progress survives reload", () => {
  const storage = memoryStorage();
  const original = P.createProgressStore(storage);
  const oldTask = P.createTask("binary-to-decimal", "easy", "1234", 1);
  original.attempt(oldTask, true);

  for (const exercise of ["decimal-hex", "base-conversion"]) {
    const first = P.createTask(exercise, "medium", "1234", 1);
    const current = P.createTask(exercise, "medium", "1234", 3);
    assert.equal(first.id, current.id);
    assert.equal(first.sourceValue, current.sourceValue);
    assert.equal(first.sourceBase, current.sourceBase);
    assert.equal(first.targetBase, current.targetBase);
    assert.equal(first.expected, current.expected);
    original.attempt(current, true);
  }
  const reloaded = P.createProgressStore(storage);
  assert.equal(reloaded.summary("numbers").points, 1);
  assert.equal(reloaded.summary("numberSystems").points, 2);

  const legacy = P.createTask("base-conversion", "medium", "1234", 3);
  const current = P.createTask("base-conversion", "medium", "1234");
  assert.deepEqual([legacy.value, legacy.sourceBase, legacy.targetBase, legacy.sourceValue, legacy.expected],
    ["59", 7, 2, "113", "111011"]);
  assert.notEqual(current.id, legacy.id);
  assert.deepEqual(P.createTask("base-conversion", "medium", current.seed, 6), current);
  assert.equal(reloaded.getRecord(legacy.id).points, 1);
  assert.equal(reloaded.getRecord(current.id), null);
  const previous = P.createTask("base-conversion", "medium", "00000000", 5);
  assert.deepEqual([previous.value, previous.sourceBase, previous.targetBase, previous.sourceValue, previous.expected],
    ["33", 10, 2, "33", "100001"]);
  assert.notEqual(current.id, previous.id);
});

test("character tasks use alphanumerics except for the expanded medium pool", () => {
  const alphanumeric = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const medium = `${"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÄÖÜäöüß"}0123456789.,;:!?'"()-+*/=<>@#$%&€§`;
  for (const exercise of ["bits-to-character", "character-to-bits"]) {
    for (const level of Object.keys(P.LEVELS)) {
      const seen = new Set();
      for (let seed = 0; seed < 1000; seed += 1) {
        const current = P.createTask(exercise, level, seed);
        assert.equal(current.charset, "de");
        assert.equal(current.bits.length, 8);
        assert.equal(current.format, 7);
        assert.equal(P.checkAnswer(current, current.expected), true);
        seen.add(current.character);
      }
      assert.deepEqual([...seen].sort(), [...(level === "medium" ? medium : alphanumeric)].sort());
    }
  }
});

test("legacy character links preserve their task identity and 8-bit values", () => {
  for (const level of Object.keys(P.LEVELS)) {
    const old = P.createTask("character-to-bits", level, "deadbeef", 2);
    const repeated = P.createTask("character-to-bits", level, "deadbeef", 2);
    const current = P.createTask("character-to-bits", level, "deadbeef", 3);
    assert.deepEqual(old, repeated);
    assert.notEqual(old.id, current.id);
    assert.equal(old.id, `character-to-bits:${level}:deadbeef`);
  }
  for (const [level, character, bits] of [
    ["easy", "ä", "11100100"], ["medium", "#", "00100011"], ["hard", "#", "00100011"]
  ]) {
    const old = P.createTask("character-to-bits", level, "deadbeef", 3);
    const current = P.createTask("character-to-bits", level, "deadbeef");
    assert.equal(old.character, character);
    assert.equal(old.bits, bits);
    assert.equal(old.id, `character-to-bits:${level}:deadbeef:v3`);
    if (level === "medium") assert.equal(current.id, old.id);
    else assert.notEqual(current.id, old.id);
  }
  const store = P.createProgressStore(memoryStorage());
  const oldMedium = P.createTask("character-to-bits", "medium", "deadbeef", 3);
  const currentMedium = P.createTask("character-to-bits", "medium", "deadbeef");
  store.attempt(oldMedium, true);
  assert.equal(store.attempt(currentMedium, true).alreadySolved, true);
  assert.throws(() => P.createTask("binary-to-decimal", "easy", 1, 7), RangeError);
});

test("next tasks avoid the same value in every direction and across difficulty changes", () => {
  for (const exercise of Object.keys(P.EXERCISES)) {
    for (const level of Object.keys(P.LEVELS)) {
      for (let seed = 0; seed < 100; seed += 1) {
        const previous = P.createTask(exercise, level, seed);
        for (const nextLevel of [level, "hard"]) {
          const next = P.createNextTask(previous, nextLevel, seed);
          const previousValue = ["integer", "radix"].includes(previous.type) ? previous.value
            : previous.type === "character" ? previous.character : previous.color.hex;
          const nextValue = ["integer", "radix"].includes(next.type) ? next.value
            : next.type === "character" ? next.character : next.color.hex;
          assert.notEqual(nextValue, previousValue, `${exercise}, ${level} → ${nextLevel}, seed ${seed}`);
          assert.deepEqual(P.createTask(exercise, nextLevel, next.seed, next.format), next);
        }
      }
    }
  }
});

test("persists local progress and resets the versioned store", () => {
  const storage = memoryStorage();
  const currentTask = task("persisted", "bits-to-character");
  P.createProgressStore(storage).attempt(currentTask, true);

  const restored = P.createProgressStore(storage);
  assert.equal(restored.summary("bits-to-character").points, 1);
  assert.equal(restored.getRecord(currentTask.id).solved, true);
  restored.reset();
  assert.equal(P.createProgressStore(storage).summary("bits-to-character").points, 0);
});

test("keeps the helper penalty for the same task after reload, but not for another task", () => {
  const storage = memoryStorage();
  const currentTask = task("helped", "bits-to-character");
  P.createProgressStore(storage).markHelperUsed(currentTask);
  const restored = P.createProgressStore(storage);
  assert.equal(restored.getProgress(currentTask).pointsAwarded, 0.5);
  assert.equal(restored.getProgress(task("unhelped", "bits-to-character")).pointsAwarded, 1);
  assert.equal(restored.attempt(currentTask, true).pointsAwarded, 0.5);
});

test("rejects malformed saved progress and propagates storage failures", () => {
  const malformed = memoryStorage({ [P.STORAGE_KEY]: JSON.stringify({ version: 1, tasks: {} }) });
  assert.throws(() => P.createProgressStore(malformed), /ungültiges Format/);

  const failingStorage = {
    getItem() { return null; },
    setItem() { throw new Error("quota"); }
  };
  const store = P.createProgressStore(failingStorage);
  assert.throws(
    () => store.attempt(task("storage-error", "color-to-bits"), false),
    /Lernstand konnte nicht gespeichert werden/
  );
});
