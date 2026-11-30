// Reaction-time test
//
// One trial:
//   WAIT screen (#background2) for a random 2–5 s
//   GO screen   (#background3): press within 1 s, timed from when it appears
//   REST screen (#background1) for 5 s
//
// Double-click #app to run a session of CONFIG.trials trials.

const CONFIG = {
  trials: 10,
  minDelayMs: 2000,       // shortest WAIT before the stimulus
  maxDelayMs: 5000,       // longest WAIT before the stimulus
  responseWindowMs: 1000, // how long the GO screen accepts a response
  restMs: 5000,           // pause between trials
};

const screens = {
  rest: document.getElementById('background1'),
  wait: document.getElementById('background2'),
  go: document.getElementById('background3'),
};

const app = document.getElementById('app');
let running = false;

// ---------- small helpers ----------

/** Random integer in [min, max], both ends included. */
function randomIntInclusive(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** A promise that resolves after `ms` milliseconds, for use with await. */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Show exactly one screen by name ('rest' | 'wait' | 'go'), or hide all with null. */
function showScreen(name) {
  for (const [key, el] of Object.entries(screens)) {
    el.style.display = key === name ? 'inline' : 'none';
  }
}

/**
 * Wait for the first press on `el`, up to `timeoutMs`.
 * Resolves with the reaction time in ms, or null if nothing was pressed in time.
 * The listener is always removed afterwards, so nothing leaks into later trials.
 */
function waitForResponse(el, timeoutMs) {
  return new Promise((resolve) => {
    const startTime = performance.now();

    const finish = (value) => {
      clearTimeout(timer);
      el.removeEventListener('pointerdown', onPress);
      resolve(value);
    };

    const onPress = () => finish(performance.now() - startTime);
    const timer = setTimeout(() => finish(null), timeoutMs);

    el.addEventListener('pointerdown', onPress);
  });
}

// ---------- the test itself ----------

/** Run one trial and return { delayMs, reactionMs } (reactionMs is null for a miss). */
async function runTrial() {
  const delayMs = randomIntInclusive(CONFIG.minDelayMs, CONFIG.maxDelayMs);

  showScreen('wait');
  await sleep(delayMs);

  showScreen('go');
  const reactionMs = await waitForResponse(screens.go, CONFIG.responseWindowMs);

  showScreen('rest');
  await sleep(CONFIG.restMs);

  return { delayMs, reactionMs };
}

/** Mean, median and miss count over a session's results. */
function summarize(results) {
  const hits = results
    .map((r) => r.reactionMs)
    .filter((ms) => ms !== null)
    .sort((a, b) => a - b);

  if (hits.length === 0) {
    return { hits: 0, misses: results.length, meanMs: null, medianMs: null };
  }

  const mean = hits.reduce((sum, ms) => sum + ms, 0) / hits.length;
  const mid = Math.floor(hits.length / 2);
  const median = hits.length % 2 ? hits[mid] : (hits[mid - 1] + hits[mid]) / 2;

  return {
    hits: hits.length,
    misses: results.length - hits.length,
    meanMs: Math.round(mean),
    medianMs: Math.round(median),
  };
}

/** Run a full session: the trials one after another, then a summary. */
async function runSession() {
  if (running) return; // ignore double-clicks while a session is in progress
  running = true;

  const results = [];
  try {
    for (let n = 1; n <= CONFIG.trials; n++) {
      const result = await runTrial();
      results.push(result);

      const label = result.reactionMs === null
        ? 'missed'
        : `${(result.reactionMs / 1000).toFixed(3)} s`;
      console.log(`Trial ${n}/${CONFIG.trials}: ${label} (waited ${result.delayMs} ms)`);
    }
  } finally {
    showScreen(null); // hide everything even if something threw
    running = false;
  }

  console.table(results);
  console.log(summarize(results));
  return results;
}

app.addEventListener('dblclick', runSession);
