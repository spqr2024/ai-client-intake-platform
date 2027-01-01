// Offline simulation. Keep the scoring thresholds aligned with backend/app/services/scoring.py.
const stages = ["New", "Qualified", "Proposal", "Won"];
const colors = ["#566cd9", "#8951b9", "#c58122", "#178063"];
const choices = ["Website", "Automation", "Mobile app", "Consulting"];
function parts(a) {
  const b = a.budget,
    n = Array.from(a.goals || "").length;
  return {
    Budget:
      b >= 10000
        ? 35
        : b >= 5000
          ? 30
          : b >= 2000
            ? 25
            : b >= 500
              ? 15
              : b > 0
                ? 5
                : 0,
    Timeline: a.timeline
      ? /asap|urgent|immediately|якнайшвидше|терміново|негайно/i.test(
          a.timeline,
        )
        ? 15
        : 10
      : 0,
    Goals: n >= 80 ? 20 : n >= 20 ? 15 : n ? 5 : 0,
    Email: a.channel === "Email" && a.contact ? 15 : 0,
    Name: a.name ? 5 : 0,
    Service: a.service ? 10 : 0,
  };
}
const score = (a) => Object.values(parts(a)).reduce((s, v) => s + v, 0);
const contacts = {
  Email: "avery@example.org",
  Telegram: "@sample_client",
  Phone: "+1 202 555 0144",
};
const fields = [
  "name",
  "service",
  "goals",
  "budget",
  "timeline",
  "channel",
  "contact",
];
const labels = [
  "Client",
  "Service",
  "Goal",
  "Budget",
  "Timeline",
  "Contact via",
  "Demo contact",
];
const questions = [
  "Hello! I’m the intake assistant. What should I call you? Use a sample name.",
  "What can we help you build?",
  "What would a good outcome look like?",
  "What’s the approximate budget in USD?",
  "When would you like to start?",
  "How should the team follow up?",
  "Confirm the fictional contact below to create your lead.",
];
const goals = [
  "Launch a store with secure checkout and real-time stock updates.",
  "Route enquiries to the right sales rep and track every follow-up.",
  "Let customers book and reschedule appointments on their phones.",
  "Review our onboarding flow and identify where clients get stuck.",
];
const money = (n) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
const seed = () =>
  [
    "Maya Bell",
    "Jon Miles",
    "Nora Hill",
    "Kai Reed",
    "Erin Park",
    "Luca West",
    "Ava Rose",
    "Tara Ellis",
    "Sam Lewis",
    "Noel Dean",
    "Eli Stone",
    "Lois Gray",
    "Alex Shaw",
    "Sora Lin",
    "Lea Marlow",
    "Ravi Das",
  ].map((name, i) => {
    const service = i % 4,
      channel = Object.keys(contacts)[i % 3],
      stage = [0, 1, 3, 2, 0, 2, 1, 3, 0, 1, 1, 2, 0, 1, 2, 0][i];
    return {
      id: 1200 - i,
      name,
      service: choices[service],
      goals: goals[service],
      budget: [
        5200, 9200, 6000, 2800, 3600, 4500, 12500, 2200, 8000, 3200, 7300, 2400,
        8400, 1400, 2500, 6800,
      ][i],
      timeline: i % 3 ? "Next month" : "ASAP",
      channel,
      contact:
        channel === "Email"
          ? name.split(" ")[0].toLowerCase() + "@example.org"
          : contacts[channel],
      stage,
      history: [
        "Sample lead created",
        ...stages.slice(1, stage + 1).map((s) => "Moved to " + s),
      ],
    };
  });
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
const key = "intake-demo-26";
let data;
function fresh() {
  return { leads: seed(), draft: {}, complete: 0 };
}
try {
  data = JSON.parse(sessionStorage.getItem(key)) || fresh();
  if (!data.saved || Date.now() - data.saved >= 1800000) data = fresh();
} catch {
  data = fresh();
}
let timer;
let expiry;
function expire() {
  clearTimeout(expiry);
  expiry = setTimeout(() => {
    data = fresh();
    save();
    render();
    flash("Demo reset after 30 minutes without saved changes");
  }, Math.max(0, 1800000 - (Date.now() - (data.saved || Date.now()))));
}
expire();
function flash(msg) {
  clearTimeout(timer);
  $("#notice").textContent = msg;
  timer = setTimeout(() => ($("#notice").textContent = ""), 2600);
}
function save() {
  try {
    data.saved = Date.now();
    expire();
    sessionStorage.setItem(key, JSON.stringify(data));
  } catch {
    flash("Storage unavailable. Changes last until reload.");
  }
}
const main = $("main"),
  modal = $("dialog");
const href = (route, text) =>
  '<a class="btn primary" href="#' + route + '">' + text + "</a>";
const heading = (label, title, copy, action) =>
  `<div class="row heading"><div><div class="eyebrow">${label}</div><h1>${title}</h1><p>${copy}</p></div>${action}</div>`;
const list = (a) =>
  "<dl>" +
  fields
    .map(
      (k, i) =>
        `<div><dt>${labels[i]}</dt><dd class="${a[k] ? "" : "muted"}">${a[k] ? esc(k === "budget" ? money(a[k]) : a[k]) : "—"}</dd></div>`,
    )
    .join("") +
  "</dl>";
const explain = (a) =>
  `<details><summary>Score breakdown · ${score(a)} / 100</summary><p>${Object.entries(
    parts(a),
  )
    .map(([k, v]) => k + " +" + v)
    .join(
      " · ",
    )}</p><p>The server awards points for a supplied email. A phone or Telegram handle alone does not earn those points.</p></details>`;
function promptAt(i, a) {
  if (i === 2)
    return (
      "For your " +
      a.service.toLowerCase() +
      " project, what should change for your customers or team?"
    );
  if (i === 4 && a.budget >= 10000)
    return "Would you like to start this larger project soon or plan ahead?";
  return questions[i];
}
const bubble = (text, mine = false) =>
  '<div class="bubble' + (mine ? " mine" : "") + '">' + esc(text) + "</div>";
const transcript = (a) =>
  fields
    .map((k, i) =>
      a[k]
        ? bubble(promptAt(i, a)) +
          bubble(k === "budget" ? money(a[k]) : a[k], true)
        : "",
    )
    .join("");
function chat() {
  const a = data.draft,
    n = fields.findIndex((k) => !a[k]),
    done = !!data.complete;
  const opts =
    [
      ["Avery Chen", "Riley Fox"],
      choices,
      [goals[choices.indexOf(a.service)]],
      ["$1,500", "$5,000", "$12,000"],
      ["ASAP", "Next month", "This quarter"],
      Object.keys(contacts),
      [contacts[a.channel]],
    ][n] || [];
  const placeholder = [
    "Sample name",
    "Pick a service",
    "Describe your goal",
    "Amount in USD",
    "Your timeline",
    "Choose a channel",
    "",
  ][n];
  const form = `<div class="choice">${opts.map((s) => `<button type="button" data-answer="${esc(s)}">${n === 6 ? "Create lead · " : ""}${esc(s)}</button>`).join("")}</div>
 ${[0, 2, 3, 4].includes(n) ? `<form id="reply"><div class="row"><input aria-label="${labels[n]}" name="answer" maxlength="${[50, 0, 400, 12, 60][n]}" autocomplete="off" placeholder="${placeholder}" ${n === 3 ? 'inputmode="numeric"' : ""} required><button class="primary">Send ↑</button></div><p class="error" role="alert"></p></form>` : ""}`;
  main.innerHTML =
    heading(
      "Client experience",
      "Start a conversation",
      "Try a project enquiry with fictional details. No sign-in or API key required.",
      href("board", "View pipeline →"),
    ) +
    `<div class="split"><section class="panel chat"><div class="row head"><div class="right"><span aria-hidden="true" class="mark">✳</span><div><h2>Intake assistant</h2><small>Simulated AI · Guided replies</small></div></div><button id="restart">${done ? "New chat" : "Start over"}</button></div>
 <div class="messages" aria-live="polite">${transcript(a)}${done ? bubble("Thanks, " + a.name + "! Your brief is ready for review. Lead #" + data.complete + " is in " + stages[lead(data.complete).stage] + ".") : bubble(promptAt(n, a))}</div>
 <div class="composer">${done ? `<div class="choice"><button class="primary" data-id="${data.complete}">Open lead #${data.complete}</button>${href("flow", "Review handoff →")}</div>` : form}</div></section>
 <section class="panel brief"><div class="row dark"><div><small>LIVE QUALIFICATION</small><h2>Project brief</h2><progress value="${done ? 7 : n}" max="7" aria-label="Answers"></progress><small>${done ? 7 : n} of 7 answers</small></div>
 <div class="ring" style="background:conic-gradient(#9af0d9 ${score(a)}%,#ffffff33 0)"><div><b>${score(a)}</b><small>/ 100</small></div></div></div>
 <div class="pad">${list(a)}${explain(a)}<p class="hint">${done ? "Brief saved. Open the lead to review the conversation and update its stage." : "Watch the score change with your answers. Only completed briefs enter the pipeline."}</p></div></section></div>`;
  const stream = $(".messages");
  stream.scrollTop = stream.scrollHeight;
  $("#restart").onclick = () => {
    data.draft = {};
    data.complete = 0;
    save();
    chat();
  };
  function answer(value) {
    if (done || fields.findIndex((k) => !a[k]) !== n) return;
    let v = value.trim();
    if (n === 3) {
      const raw = v.replace(/^\$/, "");
      v = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)
        ? Number(raw.replaceAll(",", ""))
        : 0;
    }
    if (!v || (n === 3 && v > 10000000)) {
      $(".error").textContent =
        n === 3
          ? "Enter a whole number from 1 to 10,000,000."
          : "Enter a reply.";
      return;
    }
    a[fields[n]] = v;
    if (n === 6) {
      const id = data.leads[0].id + 1;
      data.leads.unshift({
        ...a,
        id,
        stage: 0,
        history: ["Conversation completed", "Added to New"],
      });
      data.complete = id;
    }
    save();
    chat();
    const focus = $(".choice button");
    if (focus) focus.focus({ preventScroll: true });
  }
  main
    .querySelectorAll("[data-answer]")
    .forEach((b) => (b.onclick = () => answer(b.dataset.answer)));
  if ($("#reply"))
    $("#reply").onsubmit = (e) => {
      e.preventDefault();
      answer(e.target.elements.answer.value);
    };
}
function options(items, value) {
  return items
    .map(
      (s, i) =>
        `<option value="${i}" ${value === i ? "selected" : ""}>${s}</option>`,
    )
    .join("");
}
function stageSelect(a) {
  return `<select aria-label="Stage for ${esc(a.name)}" data-stage="${a.id}">${options(stages, a.stage)}</select>`;
}
modal.addEventListener("close", () => {
  if (!modal.open) modal.replaceChildren();
});
const lead = (id) => data.leads.find((l) => l.id === Number(id));
function move(id, to) {
  const a = lead(id);
  if (!a || !stages[to] || a.stage === to) return;
  a.stage = to;
  a.history.push("Moved to " + stages[to]);
  save();
  flash(a.name + " → " + stages[to]);
  if (route() === "board") lanes();
  else if (route() === "analytics") analytics();
  if (modal.open) $("#history").textContent = a.history.join(" → ");
}
function detail(id) {
  const a = lead(id);
  if (!a) return;
  modal.innerHTML = `<div class="row"><small>LEAD #${id}</small><button data-close>Close ✕</button></div><h2 id="modal-title">${esc(a.name)}</h2><div class="row"><span class="score">Score ${score(a)}/100</span>${stageSelect(a)}</div>
 <p class="eyebrow">Sample AI summary</p><p class="hint">${esc(a.name)} is looking for ${esc(a.service.toLowerCase())} support with a budget of ${money(a.budget)}. Follow up via ${a.channel}.</p>
 ${list(a)}${explain(a)}<details><summary>Conversation replay</summary><div class="transcript">${transcript(a)}</div></details>
 <h3 style="margin-top:18px">Activity</h3><p id="history">${esc(a.history.join(" → "))}</p>`;
  modal.showModal();
  modal.scrollTop = 0;
}
function board() {
  main.innerHTML =
    heading(
      "Sales workspace",
      "Lead pipeline",
      "Drag cards or use the stage menu. Select a name to review the brief.",
      href("chat", data.complete ? "New enquiry +" : "Open intake chat →"),
    ) +
    `<div class="filters"><input type="search" aria-label="Search leads" placeholder="Search by client or goal"><select aria-label="Service" id="service"><option value="">All services</option>${options(choices, -1)}</select><select aria-label="Minimum score" id="priority"><option value="0">All scores</option><option value="80">80+ points</option></select><button id="export">Export CSV ↓</button><small id="count"></small></div><div class="board"></div>`;
  $(".filters").oninput = lanes;
  $("#export").onclick = download;
  lanes();
}
function filtered() {
  const q = $("input[type=search]").value.trim().toLowerCase(),
    s = $("#service").value;
  return data.leads.filter(
    (a) =>
      (a.name + " " + a.goals).toLowerCase().includes(q) &&
      (!s || choices[+s] === a.service) &&
      score(a) >= +$("#priority").value,
  );
}
function download() {
  const rows = [
    ["ID", "Client", "Service", "Budget USD", "Stage", "Score"],
    ...filtered().map((a) => [
      a.id,
      a.name,
      a.service,
      a.budget,
      stages[a.stage],
      score(a),
    ]),
  ];
  const csv = rows
    .map((r) =>
      r
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^\s*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "intake-pipeline.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function lanes() {
  const leads = filtered();
  $("#count").textContent =
    leads.length + " of " + data.leads.length + " leads";
  $(".board").innerHTML = stages
    .map((s, i) => {
      const group = leads.filter((a) => a.stage === i);
      return `<section class="lane" data-lane="${i}"><div class="row"><h2><i style="background:${colors[i]}"></i>${s}</h2><small>${group.length}</small></div>
 ${
   group
     .map(
       (
         a,
       ) => `<article draggable="true" class="card" data-card="${a.id}"><button class="plain" data-id="${a.id}">${esc(a.name)}</button>
 <small>${a.service} · ${a.channel}</small><div class="row"><strong>${money(a.budget)}</strong><span class="score">${score(a)} pts</span></div>${stageSelect(a)}</article>`,
     )
     .join("") || '<p class="empty">No matching leads</p>'
 }</section>`;
    })
    .join("");
  main
    .querySelectorAll(".card")
    .forEach(
      (el) =>
        (el.ondragstart = (e) =>
          e.dataTransfer.setData("application/x-lead", el.dataset.card)),
    );
  main.querySelectorAll(".lane").forEach((el) => {
    el.ondragover = (e) => {
      e.preventDefault();
      el.classList.add("over");
    };
    el.ondragleave = () => el.classList.remove("over");
    el.ondrop = (e) => {
      e.preventDefault();
      el.classList.remove("over");
      move(e.dataTransfer.getData("application/x-lead"), +el.dataset.lane);
    };
  });
}
function analytics() {
  const l = data.leads,
    won = l.filter((a) => a.stage === 3),
    sum = (r) => r.reduce((v, a) => v + a.budget, 0);
  const chart = (name, labels, key) =>
    `<section class="panel pad"><h2>${name}</h2>${labels
      .map((label, i) => {
        const n = l.filter(
          (a) => a[key] === (key === "stage" ? i : label),
        ).length;
        return `<div class="stat"><div class="row"><span>${label}</span><b>${n} · ${Math.round((100 * n) / l.length)}%</b></div><div class="track"><div style="width:${(100 * n) / l.length}%;background:${colors[i]}"></div></div></div>`;
      })
      .join("")}</section>`;
  main.innerHTML =
    heading(
      "Manager dashboard",
      "Sales analytics",
      "Current snapshot of all sample and completed enquiries. Values use client budgets.",
      href("board", "View pipeline →"),
    ) +
    '<div class="metrics">' +
    [
      ["Total leads", l.length],
      ["Open pipeline", money(sum(l) - sum(won))],
      ["Won budget", money(sum(won))],
      ["Won share", Math.round((won.length / l.length) * 100) + "%"],
    ]
      .map(
        ([label, val]) =>
          `<div class="panel"><small>${label}</small><b class="metric">${val}</b></div>`,
      )
      .join("") +
    '</div><div class="split">' +
    chart("Pipeline by stage", stages, "stage") +
    chart("Service mix", choices, "service") +
    "</div>" +
    '<section class="panel pad chart"><h2>Top open opportunities</h2>' +
    (l
      .filter((a) => a.stage !== 3)
      .sort((a, b) => score(b) - score(a))
      .slice(0, 5)
      .map(
        (a) =>
          `<div class="row"><button class="plain" data-id="${a.id}">${esc(a.name)}</button><span>${money(a.budget)} · ${score(a)} pts</span></div>`,
      )
      .join("") || "<p>No open opportunities.</p>") +
    "</section>";
}
const phases = [
  ["Conversation", "Read the client’s request"],
  ["Qualification", "Extract the project requirements"],
  ["Budget & timeline", "Check the commercial fit"],
  ["Lead score", "Explain the priority"],
  ["CRM", "Save the opportunity"],
  ["Telegram", "Notify the manager"],
  ["Decision", "Choose the next step"],
];
let replayTimer;
let step = 0;
function journey() {
  clearTimeout(replayTimer);
  const a = lead(data.complete) || data.leads[0];
  const rating = score(a);
  const approved = a.stage > 0;
  const decision = approved
    ? "Stage updated · " + stages[a.stage]
    : a.followup
      ? "Follow-up requested"
      : "Review required";
  const preview = [
    bubble("What would you like to build?") +
      bubble(a.service, true) +
      bubble(a.goals, true),
    '<span class="eyebrow">Sample AI brief</span><h2>' +
      esc(a.service) +
      "</h2><p>" +
      esc(a.goals) +
      "</p><p>Contact " +
      esc(a.name) +
      " via " +
      esc(a.channel) +
      ".</p>",
    "<small>Estimated budget</small><h2>" +
      money(a.budget) +
      "</h2><p>Requested start · " +
      esc(a.timeline) +
      "</p>",
    "<h2>" +
      rating +
      " / 100</h2><p>" +
      (rating >= 80
        ? "Prioritize a discovery call."
        : "Confirm the scope before quoting.") +
      "</p>" +
      explain(a),
    "<small>Opportunity #" +
      a.id +
      "</small><h2>" +
      esc(a.name) +
      "</h2><p>" +
      money(a.budget) +
      " · " +
      esc(a.service) +
      " · " +
      stages[a.stage] +
      '</p><button data-id="' +
      a.id +
      '">Review CRM record</button>',
    '<div class="telegram"><b>➤ &nbsp; Telegram · Preview</b><h2>' +
      esc(a.name) +
      " · " +
      money(a.budget) +
      "</h2><p>" +
      esc(a.goals) +
      "</p><strong>" +
      rating +
      " points · " +
      esc(a.timeline) +
      "</strong></div>",
    "<small>" +
      decision +
      "</small><h2>" +
      esc(a.name) +
      "</h2><p>" +
      esc(a.service) +
      " · " +
      money(a.budget) +
      " · " +
      rating +
      " points</p>" +
      (approved
        ? href("board", "See pipeline →")
        : '<div class="choice"><button class="primary" id="qualify">Qualify lead</button>' +
          (a.followup
            ? href("board", "See pipeline →")
            : '<button id="follow">Request details</button>') +
          "</div>"),
  ];
  main.innerHTML =
    heading(
      "Workflow replay · #" + a.id,
      "From enquiry to decision",
      "Step through a simulated handoff. Your decision updates this tab’s CRM. No notification is sent.",
      href("chat", "Open intake chat →"),
    ) +
    '<div class="journey"><div class="steps">' +
    phases
      .map(
        ([label], i) =>
          '<button data-step="' +
          i +
          '" ' +
          (i === step ? 'aria-current="step"' : "") +
          "><span>" +
          (i < step ? "✓" : "0" + (i + 1)) +
          "</span>" +
          label +
          "</button>",
      )
      .join("") +
    '</div><section class="panel"><div class="dark row"><div><small>STEP 0' +
    (step + 1) +
    " / 07</small><h2>" +
    phases[step][1] +
    '</h2></div><span class="mark">✳</span></div><div class="frame" aria-live="polite">' +
    preview[step] +
    '</div><div class="row pad"><button id="play">▶ Replay</button><button id="next" class="primary">' +
    (step === 6 ? "Start again" : "Next step →") +
    "</button></div></section></div>";
  main.querySelectorAll("[data-step]").forEach(
    (b) =>
      (b.onclick = () => {
        step = Number(b.dataset.step);
        journey();
      }),
  );
  $("#next").onclick = () => {
    step = (step + 1) % 7;
    journey();
  };
  function play(i) {
    step = i;
    journey();
    if (i === 6) return;
    $("#play").textContent = "Pause";
    $("#play").onclick = journey;
    replayTimer = setTimeout(() => play(i + 1), 2500);
  }
  $("#play").onclick = () => play(0);
  if ($("#qualify"))
    $("#qualify").onclick = () => {
      move(a.id, 1);
      journey();
    };
  if ($("#follow"))
    $("#follow").onclick = () => {
      a.followup = true;
      a.history.push("Manager requested more details · simulation");
      save();
      journey();
    };
}
function route() {
  return ["flow", "board", "analytics"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "chat";
}
function render() {
  if (modal.open) modal.close();
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + route()) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  clearTimeout(replayTimer);
  step = 0;
  ({ flow: journey, chat, board, analytics })[route()]();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-id]");
  if (b) detail(b.dataset.id);
  if (e.target.closest("[data-close]")) modal.close();
  if (e.target.closest("[data-reset]")) {
    data = fresh();
    save();
    modal.close();
    render();
    flash("Demo reset");
  }
  if (
    e.target.closest('a[href="#chat"]') &&
    route() === "board" &&
    data.complete
  ) {
    data.complete = 0;
    data.draft = {};
    save();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.matches("[data-stage]")) {
    const id = e.target.dataset.stage;
    move(id, +e.target.value);
    if (!modal.open) main.querySelector('[data-stage="' + id + '"]')?.focus();
  }
});
$("#reset").onclick = () => {
  modal.innerHTML =
    '<h2 id="modal-title">Reset the demo?</h2><p>Discard this tab’s changes and restore the 16 sample leads.</p><div class="choice"><button data-close>Cancel</button><button class="primary" data-reset>Restore sample data</button></div>';
  modal.showModal();
};
window.addEventListener("hashchange", render);
render();
