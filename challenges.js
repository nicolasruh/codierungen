(function (root) {
  "use strict";

  const Decoder = root.BitDecoder || (typeof require === "function" ? require("./decoder.js") : null);
  const COUNTS = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6];
  const DISTANCES = [110, 105, 100, 95, 90, 85, 80, 75, 70, 65];
  const GROUPS = ["O0QDGC", "Il1|!J", "B8R3P6", "S5$268", "AÄ4R@H", "UÜVYWX", "oö0qcO", "nmruhv"];

  function integer(random, maximum) {
    return Math.floor(random() * maximum);
  }

  function shuffle(items, random) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = integer(random, i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function decimalRounds(random) {
    return [[1, 4], [5, 10], [11, 15], [16, 31], [32, 47], [48, 63]].map(([min, max]) => {
      const value = min + integer(random, max - min + 1);
      return { value, answer: value.toString(2).padStart(8, "0") };
    });
  }

  function colorRounds(random) {
    const directions = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [0, 1, 1]];
    return COUNTS.map((count, index) => {
      const rgb = Array.from({ length: 3 }, () => integer(random, 256));
      const hex = channels => "#" + channels.map(channel => channel.toString(16).padStart(2, "0")).join("").toUpperCase();
      const answer = hex(rgb);
      const distance = DISTANCES[index];
      const choices = directions.slice(0, count - 1).map(direction => hex(rgb.map((channel, i) => {
        if (!direction[i]) return channel;
        return channel + (channel + distance <= 255 ? distance : -distance);
      })));
      return { answer, choices: shuffle([answer, ...choices], random) };
    });
  }

  function characterRounds(random) {
    if (!Decoder) throw new Error("Die Zeichentabelle ist nicht geladen.");
    const table = Decoder.characterTable("de");
    const groups = shuffle(GROUPS.map(group => Array.from(group)), random);
    const all = [...new Set(groups.flat())];
    const used = new Set();
    return COUNTS.map((count, index) => {
      const group = groups[index % groups.length];
      const available = group.filter(character => !used.has(character));
      const answer = available[integer(random, available.length)];
      used.add(answer);
      const similarCount = index < 2 ? 0 : index < 5 ? 1 : count - 1;
      const similar = shuffle(group.filter(character => character !== answer), random).slice(0, similarCount);
      const related = new Set(groups.filter(candidate => candidate.includes(answer)).flat());
      const other = shuffle(all.filter(character => !related.has(character)), random)
        .slice(0, count - 1 - similar.length);
      const entry = table.find(candidate => candidate.character === answer && candidate.assigned);
      if (!entry) throw new Error(`Zeichen ${answer} fehlt in der Zeichentabelle.`);
      return { answer, value: entry.index, choices: shuffle([answer, ...similar, ...other], random) };
    });
  }

  function createRounds(kind, random = Math.random) {
    if (kind === "decimal") return decimalRounds(random);
    if (kind === "color") return colorRounds(random);
    if (kind === "character") return characterRounds(random);
    throw new RangeError("Unbekannte Challenge.");
  }

  function createTimer(startedAt) {
    let roundStartedAt = startedAt;
    let totalPenalty = 0;
    let roundPenalty = 0;
    let finishedAt = null;
    return {
      nextRound(now) {
        roundStartedAt = now;
        roundPenalty = 0;
      },
      addPenalty() {
        totalPenalty += 1000;
        roundPenalty += 1000;
      },
      finish(now) {
        if (finishedAt === null) finishedAt = now;
      },
      total(now) { return (finishedAt ?? now) - startedAt + totalPenalty; },
      round(now) { return (finishedAt ?? now) - roundStartedAt + roundPenalty; }
    };
  }

  const api = { createRounds, createTimer };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BitChallenges = api;
})(globalThis);
