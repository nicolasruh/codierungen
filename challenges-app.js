(function () {
  "use strict";

  const kind = document.body.dataset.challenge;
  const roundsElement = document.getElementById("challenge-rounds");
  const status = document.getElementById("challenge-status");
  const totalTime = document.getElementById("total-time");
  const startButton = document.getElementById("challenge-start");
  let rounds = [];
  let index = 0;
  let clock = null;
  let timer = null;
  let activeTime = null;
  let audioContext = null;

  function seconds(milliseconds) {
    return `${(milliseconds / 1000).toFixed(1)} s`;
  }

  function updateTime(now = performance.now()) {
    totalTime.textContent = seconds(clock.total(now));
    if (activeTime) activeTime.textContent = seconds(clock.round(now));
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function addStars(container) {
    const stars = element("span", "challenge-stars");
    stars.setAttribute("aria-hidden", "true");
    container.append(stars);
  }

  function reportSoundError(error) {
    console.error("Der Erfolgston konnte nicht abgespielt werden.", error);
    if (!status.textContent.includes("Ton nicht verfügbar")) status.textContent += " Ton nicht verfügbar.";
  }

  function playSuccessSound(finished) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      reportSoundError(new Error("Web Audio wird nicht unterstützt."));
      return;
    }
    try {
      if (!audioContext || audioContext.state === "closed") audioContext = new AudioContext();
      if (audioContext.state === "suspended") audioContext.resume().catch(reportSoundError);
      const start = audioContext.currentTime;
      const duration = finished ? 0.85 : 0.12;
      const oscillator = audioContext.createOscillator();
      const volume = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(finished ? 1047 : 660, start);
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(finished ? 0.22 : 0.08, start + (finished ? 0.005 : 0.02));
      volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(volume);
      volume.connect(audioContext.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        volume.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + duration);
    } catch (error) {
      reportSoundError(error);
    }
  }

  function showRound(now) {
    const round = rounds[index];
    clock.nextRound(now);
    const row = element("section", "challenge-round");
    const heading = element("div", "challenge-round-heading");
    heading.append(element("h2", "", `Aufgabe ${index + 1} von ${rounds.length}`));
    activeTime = element("span", "challenge-time", "0.0 s");
    activeTime.setAttribute("aria-label", "Zeit für diese Aufgabe");
    heading.append(activeTime);
    const prompt = element("p", "challenge-prompt");
    if (kind === "decimal") {
      prompt.append("Dezimal: ", element("code", "", String(round.value)), " → 8 Bit:");
    } else if (kind === "color") {
      prompt.append("Hexcode: ", element("code", "", round.answer));
    } else {
      const hex = round.value.toString(16).toUpperCase().padStart(2, "0");
      const bits = round.value.toString(2).padStart(8, "0");
      prompt.append("Dezimal: ", element("code", "", String(round.value)), " · Hex: ",
        element("code", "", hex), " · Binär: ", element("code", "", bits));
    }
    const options = element("div", "challenge-options");
    options.setAttribute("role", "group");
    options.setAttribute("aria-label", kind === "decimal" ? "Binärziffern" : "Antwortmöglichkeiten");
    const content = element("div", "challenge-round-content");
    content.append(prompt, options);
    row.append(heading, content);
    roundsElement.append(row);

    function solved(selected) {
      const end = performance.now();
      const finished = index + 1 === rounds.length;
      if (finished) clock.finish(end);
      updateTime(end);
      row.classList.add("solved");
      addStars(row);
      options.querySelectorAll("button").forEach(button => {
        button.disabled = true;
        button.classList.remove("wrong");
      });
      if (selected) selected.classList.add("correct");
      index += 1;
      if (finished) {
        clearInterval(timer);
        timer = null;
        activeTime = null;
        status.textContent = `Geschafft! Alle ${rounds.length} Aufgaben in ${seconds(clock.total(end))} gelöst.`;
        addStars(status);
        startButton.textContent = "Nochmals spielen";
        startButton.focus();
      } else {
        status.textContent = `Richtig! Weiter mit Aufgabe ${index + 1} von ${rounds.length}.`;
        showRound(end);
      }
      playSuccessSound(finished);
    }

    if (kind === "decimal") {
      const bits = Array(8).fill("0");
      bits.forEach((bit, bitIndex) => {
        const button = element("button", "bit-button", bit);
        button.type = "button";
        const label = () => button.setAttribute("aria-label", `Bit ${bitIndex + 1} von links: ${bits[bitIndex]}`);
        label();
        button.addEventListener("click", () => {
          bits[bitIndex] = bits[bitIndex] === "0" ? "1" : "0";
          button.textContent = bits[bitIndex];
          label();
          if (bits.join("") === round.answer) solved(null);
        });
        options.append(button);
      });
    } else {
      round.choices.forEach((choice, choiceIndex) => {
        const button = element("button", kind === "color" ? "color-button" : "character-button");
        button.type = "button";
        if (kind === "color") {
          const rgb = [1, 3, 5].map(position => Number.parseInt(choice.slice(position, position + 2), 16));
          button.style.backgroundColor = choice;
          button.setAttribute("aria-label", `Farboption ${choiceIndex + 1}: Rot ${rgb[0]}, Grün ${rgb[1]}, Blau ${rgb[2]}`);
        } else {
          button.textContent = choice;
          button.setAttribute("aria-label", `Zeichen ${choice}`);
        }
        button.addEventListener("click", () => {
          if (choice === round.answer) {
            solved(button);
          } else {
            clock.addPenalty();
            updateTime();
            options.querySelectorAll(".wrong").forEach(other => other.classList.remove("wrong"));
            button.classList.add("wrong");
            status.textContent = "Noch nicht richtig – eine Sekunde extra. Versuche es erneut.";
          }
        });
        options.append(button);
      });
    }
    options.querySelector("button").focus();
  }

  startButton.addEventListener("click", () => {
    if (timer !== null) clearInterval(timer);
    rounds = window.BitChallenges.createRounds(kind);
    index = 0;
    roundsElement.replaceChildren();
    status.textContent = `Los geht's! Aufgabe 1 von ${rounds.length}.`;
    startButton.textContent = "Neu starten";
    document.getElementById("challenge-clock").hidden = false;
    const now = performance.now();
    clock = window.BitChallenges.createTimer(now);
    showRound(now);
    updateTime(now);
    timer = setInterval(updateTime, 100);
  });
})();
