const sentences = [
  "Ich möchte eine Wasser.", "Das ist ein schöne Tasche.", "Wo ist der Toilette?", "Ich brauche einen Flasche Milch.", "Die Bus kommt gleich.",
  "Heute ich gehe ins Kino.", "Morgen wir kaufen Brot.", "Am Montag ich arbeite im Büro.", "Dann ich trinke einen Kaffee.", "Jetzt du kannst bezahlen.",
  "Ich sehe der Mann.", "Ich helfe meine Schwester.", "Ich fahre mit den Bus.", "Das Geschenk ist für mein Bruder.", "Ich spreche mit die Ärztin.",
  "Ich gehe Supermarkt.", "Ich war gestern Kino.", "Er wartet den Bus.", "Wir fahren morgen der Stadt.", "Ich freue mich das Wochenende.",
];
const lines = [
  "Guten Morgen! Möchten Sie einen Kaffee mit Milch oder lieber einen Tee?",
  "Hier ist Ihre Rechnung. Das macht drei Wochenkarten und zwei Einzelfahrkarten.",
  "Die Straße ist gleich rechts. Gehen Sie über die Brücke bis zur nächsten Ampel.",
  "Der Käsekuchen kostet 3,50 €. Möchten Sie dazu ein Glas Wasser?",
  "Am Montag um 10:30 Uhr haben wir noch einen Termin für Sie frei.",
  "Entschuldigung, das ist mein Fehler. Ich bringe Ihnen sofort den richtigen Salat.",
  "Die größere Hose hängt links neben den grünen Pullovern in Größe M.",
  "Fahren Sie mit der Linie 12 und steigen Sie am Hauptbahnhof aus.",
  "Zum Frühstück esse ich meist Brötchen und trinke einen großen Kaffee.",
  "Wir können getrennt zahlen. Möchten Sie bar oder mit Karte bezahlen?",
];
const $ = (id) => document.getElementById(id);
const addOptions = (select, values) => values.forEach((value, index) => select.add(new Option(value, String(index))));
const control = "Guten Morgen. Ich möchte einen Kaffee, bitte.";
$("fixture").add(new Option("Control · correct German", "control"));
addOptions($("fixture"), sentences.map((_, index) => String(index + 1)));
addOptions($("sample"), lines.map((_, index) => String(index + 1)));
$("fixture").onchange = () => {
  $("sentence").textContent = $("fixture").value === "control" ? control : sentences[$("fixture").value];
  $("transcript").textContent = "";
  scoreButtons.forEach((button) => { button.disabled = true; });
};
$("sample").onchange = () => { $("line").textContent = lines[$("sample").value]; };
$("sample").onchange();

const scoreButtons = [...document.querySelectorAll("[data-score]")];
$("fixture").onchange();
const scores = new Map();
let latency = null;
scoreButtons.forEach((button) => {
  button.onclick = () => {
    if ($("fixture").value === "control") return;
    scores.set($("fixture").value, { score: button.dataset.score, latency });
    const results = [...scores.values()];
    const times = results.flatMap((result) => result.latency === null ? [] : [result.latency]).sort((a, b) => a - b);
    $("results").textContent = ["kept", "repaired", "other"].map((score) => score + " " + results.filter((result) => result.score === score).length).join(" · ")
      + " · " + results.length + "/20 scored"
      + (times.length ? " · Stop-to-final median " + times[Math.ceil(times.length * .5) - 1] + " ms, p90 " + times[Math.ceil(times.length * .9) - 1] + " ms (" + times.length + " measured)" : "");
  };
});

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const capability = { langs: ["de-DE"], processLocally: true };
let availability = null;
const guidedResults = [];
let runningGuided = false;
let advanceTimer;
let silentAttempts = 0;

function showGuidedResults() {
  $("guided-review").hidden = guidedResults.length === 0;
  $("guided-results").textContent = guidedResults.map(({ expected, actual }, index) =>
    (index + 1) + ". " + expected + "\n   " + (actual || "[No final transcript]")
  ).join("\n");
}

function startGuidedPrompt() {
  $("fixture").value = String(guidedResults.length);
  $("fixture").onchange();
  $("guided-status").textContent = "Sentence " + (guidedResults.length + 1) + " of " + sentences.length;
  $("start").onclick();
}

function pauseGuided(message) {
  runningGuided = false;
  clearTimeout(advanceTimer);
  $("start").disabled = $("fixture").disabled = false;
  $("guided").textContent = guidedResults.length === sentences.length ? "Start new guided test" : "Resume guided test";
  $("guided-status").textContent = message;
  $("guided-review").open = guidedResults.length === sentences.length;
}

$("guided").onclick = () => {
  if (runningGuided) {
    pauseGuided("Test paused.");
    if (!$("stop").disabled) recognition.abort();
    return;
  }
  if (guidedResults.length === sentences.length) {
    guidedResults.length = 0;
    showGuidedResults();
  }
  silentAttempts = 0;
  runningGuided = true;
  $("guided").textContent = "Pause guided test";
  startGuidedPrompt();
};
async function checkPack() {
  availability = null;
  try {
    if (typeof Recognition?.available === "function" && "processLocally" in new Recognition()) {
      availability = await Recognition.available(capability);
    }
  } catch {
    // Unsupported or blocked browser feature.
  }
  $("start").disabled = $("guided").disabled = availability !== "available";
  $("install").disabled = !["downloadable", "downloading"].includes(availability) || typeof Recognition?.install !== "function";
  $("stt").textContent = availability === "available" ? "German on-device recognition is ready."
    : availability === "downloadable" || availability === "downloading" ? "The German language pack is needed."
      : "On-device German recognition is unavailable in this browser.";
}
$("install").onclick = async () => {
  $("install").disabled = true;
  $("stt").textContent = "Installing German language pack…";
  try { await Recognition.install(capability); } finally { await checkPack(); }
};
let recognition;
let stopAt;
$("start").onclick = () => {
  if (availability !== "available") return;
  recognition = new Recognition();
  recognition.lang = "de-DE";
  recognition.processLocally = true;
  recognition.continuous = true;
  recognition.interimResults = true;
  stopAt = null;
  latency = null;
  let audioStarted = false;
  let heardSpeech = false;
  let noMatch = false;
  let failure = "";
  const guided = runningGuided;
  let finalText = "";
  let preview = "";
  $("transcript").textContent = "";
  scoreButtons.forEach((button) => { button.disabled = true; });
  $("fixture").disabled = $("start").disabled = true;
  $("stop").disabled = false;
  if (!guided) $("guided").disabled = true;
  $("stt").textContent = "Waiting for microphone…";
  recognition.onaudiostart = () => {
    audioStarted = true;
    $("stt").textContent = guided ? "Speak now." : "Listening locally. Select Stop when finished.";
  };
  recognition.onspeechstart = () => {
    heardSpeech = true;
    $("stt").textContent = guided ? "Listening…" : "Speech detected. Select Stop when finished.";
  };
  recognition.onspeechend = () => {
    if (guided && stopAt === null) $("stop").onclick();
  };
  recognition.onnomatch = () => { noMatch = true; };
  recognition.onresult = (event) => {
    finalText = "";
    preview = "";
    for (const result of Array.from(event.results)) {
      if (result.isFinal) finalText += result[0].transcript;
      else preview += result[0].transcript;
    }
    $("transcript").textContent = finalText + preview;
    if (finalText.trim() && stopAt !== null) latency = Math.round(performance.now() - stopAt);
    $("stt").textContent = stopAt === null ? (guided ? "Listening…" : "Listening locally. Select Stop when finished.") : "Finishing transcription…";
  };
  recognition.onerror = (event) => {
    failure = {
      "not-allowed": "Microphone permission was denied. Allow microphone access for this page.",
      "audio-capture": "The browser could not capture microphone audio. Check the selected input.",
      "no-speech": "The microphone opened, but the browser detected no speech.",
      "language-not-supported": "The browser could not start the German on-device language pack.",
    }[event.error] ?? "Recognition error · " + event.error;
    $("stt").textContent = failure;
  };
  recognition.onend = () => {
    $("fixture").disabled = $("start").disabled = false;
    $("stop").disabled = true;
    $("guided").disabled = false;
    if (guided) {
      if (!runningGuided) return;
      if (!heardSpeech && !noMatch && !finalText.trim() && (audioStarted || failure.includes("no speech"))) {
        if (silentAttempts++ === 0) {
          scheduleGuidedPrompt();
        } else {
          pauseGuided("No speech detected twice. Resume when you’re ready.");
        }
        return;
      }
      if (failure) {
        pauseGuided(failure);
        return;
      }
      silentAttempts = 0;
      guidedResults.push({ expected: sentences[guidedResults.length], actual: finalText });
      showGuidedResults();
      if (guidedResults.length === sentences.length) {
        pauseGuided("All 20 recordings transcribed. Results are ready for scoring.");
      } else {
        scheduleGuidedPrompt();
      }
      return;
    }
    if (!failure && finalText.trim() && !preview.trim()) {
      $("transcript").textContent = finalText;
      $("stt").textContent = latency === null ? "Final transcript · no Stop-to-final measurement"
        : "Final transcript · " + latency + " ms after Stop";
      scoreButtons.forEach((button) => { button.disabled = $("fixture").value === "control"; });
    } else {
      $("stt").textContent = failure
        || (preview.trim() ? "The browser returned a preview but did not finalize it."
          : heardSpeech || noMatch ? "The browser heard speech but returned no match."
            : audioStarted ? "The microphone opened, but the browser detected no speech."
              : "Recognition ended before the microphone started.");
    }
  };
  try { recognition.start(); } catch { failure = "Could not start recognition."; recognition.onend(); }
};
function scheduleGuidedPrompt() {
  $("fixture").disabled = $("start").disabled = true;
  $("stt").textContent = "Preparing the next prompt…";
  advanceTimer = setTimeout(startGuidedPrompt, 850);
}

$("stop").onclick = () => {
  stopAt = performance.now();
  $("stop").disabled = true;
  $("stt").textContent = "Finishing transcription…";
  recognition.stop();
};
void checkPack();

let voices = [];
function loadVoices() {
  voices = speechSynthesis.getVoices().filter((voice) => voice.localService && /^de(?:[-_]|$)/i.test(voice.lang));
  $("voice").replaceChildren();
  addOptions($("voice"), voices.map((voice) => voice.name + " (" + voice.lang + ")"));
  $("play").disabled = voices.length === 0;
  $("tts").textContent = voices.length ? "Rate clarity and naturalness as you listen." : "No local German voice detected.";
}
if ("speechSynthesis" in window) {
  speechSynthesis.addEventListener("voiceschanged", loadVoices);
  loadVoices();
} else {
  $("tts").textContent = "Speech playback is unavailable in this browser.";
}
$("play").onclick = () => {
  const voice = voices[$("voice").value];
  if (!voice) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(lines[$("sample").value]);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = $("slow").checked ? 0.75 : 1;
  const started = performance.now();
  let first = null;
  utterance.onstart = () => {
    first = Math.round(performance.now() - started);
    $("tts").textContent = "Playback started in about " + first + " ms.";
  };
  utterance.onend = () => {
    $("tts").textContent = (first === null ? "" : "Start event " + first + " ms · ") + "finished in " + Math.round(performance.now() - started) + " ms.";
  };
  utterance.onerror = (event) => { $("tts").textContent = "Playback error · " + event.error; };
  speechSynthesis.speak(utterance);
};
