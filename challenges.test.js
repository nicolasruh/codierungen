"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Challenges = require("./challenges.js");
const Decoder = require("./decoder.js");

function randomGenerator(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test("Dez2Bin generates six progressively larger eight-bit conversions", () => {
  for (let seed = 0; seed < 100; seed += 1) {
    const rounds = Challenges.createRounds("decimal", randomGenerator(seed));
    assert.equal(rounds.length, 6);
    for (const [index, round] of rounds.entries()) {
      assert.match(round.answer, /^[01]{8}$/);
      assert.equal(Number.parseInt(round.answer, 2), round.value);
      if (index) assert.ok(round.value > rounds[index - 1].value);
    }
  }
});

test("color rounds have increasing choice counts and progressively closer distinct colors", () => {
  for (let seed = 0; seed < 100; seed += 1) {
    const rounds = Challenges.createRounds("color", randomGenerator(seed));
    assert.equal(rounds.length, 10);
    let previousCount = 0;
    let previousDistance = Infinity;
    for (const round of rounds) {
      assert.match(round.answer, /^#[0-9A-F]{6}$/);
      assert.ok(round.choices.includes(round.answer));
      assert.equal(new Set(round.choices).size, round.choices.length);
      assert.ok(round.choices.length >= previousCount);
      const channels = hex => [1, 3, 5].map(position => Number.parseInt(hex.slice(position, position + 2), 16));
      const target = channels(round.answer);
      const distances = round.choices.filter(choice => choice !== round.answer).map(choice => {
        assert.match(choice, /^#[0-9A-F]{6}$/);
        return Math.max(...channels(choice).map((value, i) => Math.abs(value - target[i])));
      });
      assert.ok(distances.every(distance => distance > 0 && distance < previousDistance));
      previousCount = round.choices.length;
      previousDistance = Math.max(...distances);
    }
    assert.equal(rounds[0].choices.length, 2);
    assert.equal(rounds.at(-1).choices.length, 6);
    assert.ok(previousDistance >= 65);
  }
});

test("character rounds map printable distinct choices to the correct Windows-1252 byte", () => {
  const table = Decoder.characterTable("de");
  const similarGroups = ["O0QDGC", "Il1|!J", "B8R3P6", "S5$268", "AÄ4R@H", "UÜVYWX", "oö0qcO", "nmruhv"];
  for (let seed = 0; seed < 100; seed += 1) {
    const rounds = Challenges.createRounds("character", randomGenerator(seed));
    assert.equal(rounds.length, 10);
    assert.equal(new Set(rounds.map(round => round.answer)).size, rounds.length);
    let previousCount = 0;
    for (const [index, round] of rounds.entries()) {
      assert.equal(table[round.value].character, round.answer);
      assert.equal(table[round.value].label, round.answer);
      assert.ok(round.choices.includes(round.answer));
      assert.equal(new Set(round.choices).size, round.choices.length);
      assert.ok(round.choices.length >= previousCount);
      assert.ok(round.choices.every(choice => table.some(entry => entry.character === choice && entry.label === choice)));
      if (index >= 5) assert.ok(similarGroups.some(group => round.choices.every(choice => group.includes(choice))));
      previousCount = round.choices.length;
    }
    assert.equal(rounds[0].choices.length, 2);
    assert.equal(rounds.at(-1).choices.length, 6);
  }
});

test("unknown challenge types are rejected", () => {
  assert.throws(() => Challenges.createRounds("unknown"), RangeError);
});

test("each wrong answer adds one second to the round and total, including across rounds", () => {
  const clock = Challenges.createTimer(1000);
  assert.equal(clock.total(1400), 400);
  clock.addPenalty();
  clock.addPenalty();
  assert.equal(clock.total(1500), 2500);
  assert.equal(clock.round(1500), 2500);
  clock.nextRound(1500);
  assert.equal(clock.total(1700), 2700);
  assert.equal(clock.round(1700), 200);
  clock.addPenalty();
  assert.equal(clock.total(1900), 3900);
  assert.equal(clock.round(1900), 1400);
  clock.finish(1900);
  assert.equal(clock.total(5000), 3900);
  assert.equal(clock.round(5000), 1400);
  clock.finish(5000);
  assert.equal(clock.total(6000), 3900);
  const restarted = Challenges.createTimer(2000);
  assert.equal(restarted.total(2000), 0);
  assert.equal(restarted.round(2000), 0);
});
