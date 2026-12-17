const listEl = document.getElementById("status-list");
const lastCheckedEl = document.getElementById("last-checked");
const refreshBtn = document.getElementById("refresh-btn");

let config = { intervalSeconds: 30, targets: [] };
let timerId = null;

async function loadConfig() {
  const res = await fetch("./targets.json", { cache: "no-store" });
  config = await res.json();
}

async function checkTarget(target) {
  const start = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    await fetch(target.url, {
      method: "GET",
      mode: "no-cors",
      cache: "no-store",
      signal: controller.signal,
    });
    const ms = Math.round(performance.now() - start);
    return { ...target, status: "UP", latency: `${ms} ms` };
  } catch (err) {
    const ms = Math.round(performance.now() - start);
    return {
      ...target,
      status: "DOWN",
      latency: err.name === "AbortError" ? "Timeout (6s)" : `${ms} ms`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function render(results) {
  listEl.innerHTML = results
    .map((item) => {
      const badgeClass =
        item.status === "UP" ? "up" : item.status === "DOWN" ? "down" : "checking";
      return `
        <article class="card">
          <div>
            <div class="target-name">${item.name}</div>
            <div class="target-url">${item.url}</div>
          </div>
          <div class="meta">
            <span class="badge ${badgeClass}">${item.status}</span>
            <div class="latency">${item.latency || ""}</div>
          </div>
        </article>
      `;
    })
    .join("");
}

async function runChecks() {
  if (!config.targets.length) return;

  render(config.targets.map((t) => ({ ...t, status: "CHECKING", latency: "..." })));
  const results = await Promise.all(config.targets.map(checkTarget));
  render(results);

  const now = new Date().toLocaleTimeString();
  lastCheckedEl.textContent = `Last checked at ${now} · Every ${config.intervalSeconds}s`;
}

async function init() {
  await loadConfig();
  await runChecks();

  if (timerId) clearInterval(timerId);
  timerId = setInterval(runChecks, (config.intervalSeconds || 30) * 1000);
}

refreshBtn.addEventListener("click", runChecks);
init();