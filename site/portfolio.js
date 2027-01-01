const get = (id) => document.getElementById(id);
const budget = get("budget");
function updateScore() {
  const amount = Number(budget.value);
  const score =
    60 +
    (amount >= 10000 ? 35 : amount >= 5000 ? 30 : amount >= 2000 ? 25 : 15);
  get("price").textContent = "$" + amount.toLocaleString("en-US");
  get("score").textContent = score;
  get("score").style.setProperty("--val", score + "%");
  budget.setAttribute(
    "aria-valuetext",
    amount + " dollars, " + score + " out of 100 points",
  );
}
budget.oninput = updateScore;
updateScore();
const dialog = document.querySelector("dialog");
let current;
dialog.onclose = () => current?.abort();
get("launch").onclick = async (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const control = new AbortController();
  current = control;
  dialog.showModal();
  get("wake").textContent = "Connecting to IntakeAI";
  get("progress").textContent =
    "The free server may need a minute to wake up. The interactive demo is available immediately.";
  const stop = setTimeout(() => control.abort(), 90000);
  try {
    const response = await fetch(
      "https://ai-client-intake-platform.onrender.com/health",
      { signal: control.signal, cache: "no-store", credentials: "omit" },
    );
    if (!response.ok || (await response.json()).status !== "ok") throw Error();
    if (current !== control || !dialog.open) return;
    get("wake").textContent = "The API is ready";
    get("status").textContent =
      "API ready at " + new Date().toLocaleTimeString();
    get("progress").textContent =
      "Open the live site and select the chat button. The web interface may still be starting.";
  } catch {
    if (!dialog.open || current !== control) return;
    get("wake").textContent = "Still waiting for the API";
    get("progress").textContent =
      "We could not confirm readiness. Try the local sandbox or open the live site directly.";
    get("status").textContent = "Readiness unconfirmed · Sandbox available";
  } finally {
    clearTimeout(stop);
  }
};
