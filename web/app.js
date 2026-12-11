"use strict";
const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const rolesDept = [
  "engineering",
  "programming",
  "training",
  "records",
  "guest",
];
const pages = {
  overview: ["Overview", "overview"],
  requests: ["Requests", "requests"],
  evidence: ["Evidence review", "evidence"],
  matters: ["Board matters", "matter"],
  scorecards: ["Scorecards", "score"],
  projects: ["Projects", "briefcase"],
  registry: ["Indicator register", "target"],
  packs: ["Reporting packs", "report"],
  outbox: ["Notifications", "bell"],
  audit: ["Audit history", "history"],
  tour: ["Board walkthrough", "presentation"],
};
let S,
  role = "manager",
  page = "overview",
  search = "",
  filter = "All",
  period = "Q4 2026",
  contract = "CEO",
  modalContext = null,
  busy = false,
  focusBefore = null;
const btn = (label, act, args = "", cls = "", ic = "") =>
  '<button type="button" class="btn ' +
  cls +
  '" data-act="' +
  act +
  '" data-arg="' +
  esc(args) +
  '">' +
  (ic ? icon(ic, 16) : "") +
  esc(label) +
  "</button>";
const tag = (t, color = "muted") =>
  '<span class="tag ' + color + '">' + esc(t) + "</span>";
const panel = (title, body, action = "") =>
  '<section class="panel"><div class="panelhead"><h2>' +
  esc(title) +
  "</h2>" +
  action +
  "</div>" +
  body +
  "</section>";
const empty = (s) =>
  '<div class="empty">' +
  icon("checkcircle", 24) +
  " <span>" +
  esc(s) +
  "</span></div>";
const by = (rows, id) => rows.find((x) => x.id === id);
const dep = (r) => S.roles[r]?.[1] || r;
const name = (r) => S.roles[r]?.[0] || r;
const contributor = () => rolesDept.includes(role);
const dateFmt = (d) =>
  d
    ? new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
const short = (d) =>
  d
    ? new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      })
    : "—";
const daysLate = (a) =>
  Math.max(
    0,
    Math.round((Date.parse(S.config.asOf) - Date.parse(a.due)) / 86400000),
  );
const outstanding = (a) => ["Requested", "Returned"].includes(a.status);
const overdue = (a) => outstanding(a) && daysLate(a) > 0;
const statusColor = (s) =>
  ({
    Verified: "green",
    Published: "green",
    Closed: "green",
    Agreed: "green",
    Submitted: "blue",
    Prepared: "blue",
    Returned: "amber",
    Requested: "muted",
    Open: "blue",
    Gap: "amber",
    Unmeasured: "amber",
    Proposed: "blue",
  })[s] || "muted";
const kv = (k, v) =>
  '<div class="kv"><span>' +
  esc(k) +
  "</span><span>" +
  esc(v ?? "—") +
  "</span></div>";
const opts = (pairs, v = "") =>
  pairs
    .map(
      ([id, l]) =>
        '<option value="' +
        esc(id) +
        '" ' +
        (id === v ? "selected" : "") +
        ">" +
        esc(l) +
        "</option>",
    )
    .join("");
const inp = (k, l, type = "text", val = "", required = true) =>
  '<label class="field">' +
  esc(l) +
  '<input name="' +
  k +
  '" type="' +
  type +
  '" value="' +
  esc(val) +
  '" ' +
  (type === "number" ? 'step="any" ' : "") +
  (required ? "required" : "") +
  "></label>";
const area = (k, l, v = "") =>
  '<label class="field">' +
  esc(l) +
  '<textarea name="' +
  k +
  '" required>' +
  esc(v) +
  "</textarea></label>";
const select = (k, l, pairs, v = "") =>
  '<label class="field">' +
  esc(l) +
  '<select name="' +
  k +
  '">' +
  opts(pairs, v) +
  "</select></label>";
const projectOpts = () => S.projects.map((p) => [p.id, p.title]);
const ownerOpts = () => rolesDept.map((o) => [o, name(o)]);
const emptyMsg = "No records match this view.";
function available() {
  return contributor()
    ? ["requests", "outbox", "audit", "tour"]
    : [
        "overview",
        "requests",
        "evidence",
        "matters",
        "scorecards",
        "projects",
        "registry",
        "packs",
        "outbox",
        "audit",
        "tour",
      ];
}
function notify(text) {
  $("alerts").innerHTML = '<div class="notifybar">' + esc(text) + "</div>";
  clearTimeout(notify.timeout);
  notify.timeout = setTimeout(() => ($("alerts").innerHTML = ""), 4500);
}
function closeDialog() {
  modalContext = null;
  $("modal").innerHTML = "";
  document.body.classList.remove("printmode");
  focusBefore?.focus?.();
}
function dialog(title, body, label = "", cx = {}) {
  if (!modalContext) focusBefore = document.activeElement;
  modalContext = cx;
  $("modal").innerHTML =
    '<div class="overlay"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlgtitle"><div class="dialoghead"><div>' +
    (label ? '<span class="slabel">' + esc(label) + "</span>" : "") +
    '<h2 id="dlgtitle">' +
    esc(title) +
    '</h2></div><button class="btn icononly" aria-label="Close dialog" data-act="dismiss">' +
    icon("close") +
    "</button></div>" +
    body +
    '<div class="formerr" id="form-error" role="alert"></div></section></div>';
  document.querySelector(".dialog button")?.focus();
}
function form(action, fields, submit, id = "", extra = {}) {
  return (
    '<form id="business-form" data-command="' +
    action +
    '" data-id="' +
    esc(id) +
    '" data-extra="' +
    esc(JSON.stringify(extra)) +
    '">' +
    fields +
    '<div class="dialogfoot">' +
    btn("Cancel", "dismiss") +
    '<button class="btn primary" type="submit">' +
    esc(submit) +
    "</button></div></form>"
  );
}
function go(to, f = "All") {
  if (!available().includes(to)) to = contributor() ? "requests" : "overview";
  page = to;
  filter = f;
  search = "";
  closeDialog();
  history.replaceState(null, "", "#" + page);
  render();
  window.scrollTo(0, 0);
}
function nav(to, label) {
  return (
    '<button class="navbtn ' +
    (page === to ? "active" : "") +
    '" data-act="nav" data-arg="' +
    to +
    '">' +
    icon(pages[to][1]) +
    esc(label || pages[to][0]) +
    "</button>"
  );
}
function head(title, desc, actions = "") {
  return (
    '<div class="pagehead"><div><h1>' +
    esc(title) +
    '</h1><p class="lead">' +
    esc(desc) +
    '</p></div><div class="actions">' +
    actions +
    "</div></div>"
  );
}
function row(title, desc, end = "", act = "", id = "", ic = "", colour = "") {
  const guts =
    (ic ? '<span class="mark ' + colour + '">' + icon(ic) + "</span>" : "") +
    '<span class="rowmain"><span class="rowtitle">' +
    esc(title) +
    '</span><span class="sub">' +
    esc(desc) +
    "</span></span>" +
    end;
  return act
    ? '<button class="row listlink" data-act="' +
        act +
        '" data-arg="' +
        esc(id) +
        '">' +
        guts +
        "</button>"
    : '<div class="row">' + guts + "</div>";
}
function assigned(a) {
  let r = by(S.requests, a.request);
  return row(
    r.title,
    dep(a.owner) + " · due " + short(a.due),
    overdue(a)
      ? tag(daysLate(a) + "d overdue", "amber")
      : tag(a.status, statusColor(a.status)),
    "assignment",
    a.id,
    r.kind === "Quarterly return" ? "target" : "request",
    overdue(a) ? "amber" : "",
  );
}
function followupRow(a) {
  const key = [a.id, a.due, a.revisions.length, S.config.asOf, "remind"].join(
    ":",
  );
  const previous = S.messages.find((m) => m.key === key);
  return (
    '<div class="followup-row">' +
    assigned(a) +
    (previous
      ? btn("View reminder", "message", previous.id, "small", "mail")
      : btn("Follow up", "followup", a.id, "small", "send")) +
    "</div>"
  );
}
function reviewRow(a) {
  let r = by(S.requests, a.request);
  return row(
    a.revisions.at(-1)?.evidence || r.title,
    dep(a.owner) + " · " + short(a.revisions.at(-1)?.time),
    icon("right", 15),
    "assignment",
    a.id,
    "evidence",
    "blue",
  );
}
function matterRow(m) {
  return row(
    m.title,
    m.id + " · " + dep(m.owner),
    tag(
      m.status === "Verified" ? "Ready to close" : m.status,
      statusColor(m.status),
    ),
    "matterDetail",
    m.id,
    "matter",
  );
}
function metric(title, n, sub, ic, pg, f, c = "") {
  return (
    '<button class="metric statbutton" data-act="metric" data-arg="' +
    pg +
    "|" +
    f +
    '"><div class="metricline"><span class="metriccap">' +
    title +
    '</span><span class="metricicon ' +
    c +
    '">' +
    icon(ic, 17) +
    '</span></div><strong class="metricvalue">' +
    n +
    '</strong><span class="sub">' +
    sub +
    "</span></button>"
  );
}
function published(c) {
  return S.packs.find((p) => p.contract === c && p.status === "Published");
}
function snapshot(c, per) {
  return per === "Q1 2027"
    ? S.cards[c]
    : S.packs.find(
        (p) => p.contract === c && p.period === per && p.status === "Published",
      )?.payload;
}
function overview() {
  let late = S.assignments
      .filter(overdue)
      .sort((a, b) => a.due.localeCompare(b.due)),
    waiting = S.assignments.filter((a) => a.status === "Submitted"),
    open = S.matters.filter((m) => m.status !== "Closed"),
    packs = S.packs.filter((p) => p.status === "Published");
  const sc = ["CEO", "Chair"]
    .map((c) => {
      let p = published(c),
        a = p.payload;
      return (
        '<button class="listlink" style="padding:9px 0" data-act="published" data-arg="' +
        esc(p.id) +
        '"><div class="scoreline"><span class="rowtitle">' +
        (c === "CEO" ? "CEO performance" : "Board Chair") +
        "</span><span><strong>" +
        (a.score ?? "—") +
        '</strong> / 6</span></div><div class="coverage"><i style="width:' +
        a.coverage +
        '%"></i></div><div class="scoreline sub"><span>' +
        esc(p.period) +
        " · Published</span><span>" +
        a.coverage +
        "% measured</span></div></button>"
      );
    })
    .join("");
  return (
    head(
      "Performance overview",
      "Monitoring & Evaluation  /  " + dateFmt(S.config.asOf),
      role === "manager"
        ? btn("Board briefing", "brief", "", "", "presentation") +
            btn("Request update", "newRequest", "", "primary", "plus")
        : btn("Board briefing", "brief", "", "", "presentation"),
    ) +
    '<div class="metrics">' +
    metric(
      "Overdue requests",
      late.length,
      "Awaiting a contribution",
      "clock",
      "requests",
      "Overdue",
      "amber",
    ) +
    metric(
      "Evidence to review",
      waiting.length,
      "Submitted for assessment",
      "evidence",
      "evidence",
      "Submitted",
      "blue",
    ) +
    metric(
      "Open board matters",
      open.length,
      open.filter((m) => m.status === "Verified").length + " ready for closure",
      "matter",
      "matters",
      "Open",
    ) +
    metric(
      "Published packs",
      packs.length,
      "Frozen reporting editions",
      "report",
      "packs",
      "Published",
    ) +
    "</div>" +
    '<div class="twocol stretch">' +
    panel(
      "Overdue requests",
      late
        .slice(0, 3)
        .map((a) => (role === "manager" ? followupRow(a) : assigned(a)))
        .join("") || empty("All outstanding requests are within deadline."),
      btn("View all", "metric", "requests|Overdue", "linkbtn"),
    ) +
    panel(
      "Evidence awaiting review",
      waiting.slice(0, 3).map(reviewRow).join("") ||
        empty("The evidence queue is clear."),
      btn("Open queue", "metric", "evidence|Submitted", "linkbtn"),
    ) +
    panel(
      "Executive scorecards",
      sc,
      btn("Compare", "nav", "scorecards", "linkbtn"),
    ) +
    panel(
      "Open board matters",
      open.slice(0, 3).map(matterRow).join("") ||
        empty("All board matters are closed."),
      btn("Register", "nav", "matters", "linkbtn"),
    ) +
    '</div><div class="sectiongap highlight"><div><h2>Board walkthrough</h2><p>Rehearse the contribution, verification and publication cycle with fictional records.</p></div>' +
    btn("Open walkthrough", "nav", "tour", "", "presentation") +
    "</div>"
  );
}
function filters(options, placeholder) {
  return (
    '<div class="filterbar"><input id="search" aria-label="Search records" placeholder="' +
    esc(placeholder) +
    '" value="' +
    esc(search) +
    '"><select id="filter" aria-label="Filter records">' +
    opts(
      options.map((x) => [x, x]),
      filter,
    ) +
    "</select></div>"
  );
}
function match(...values) {
  return values.join(" ").toLowerCase().includes(search.toLowerCase());
}
function listBody() {
  if (page === "requests" || page === "evidence") {
    let evid = page === "evidence";
    let list = S.assignments.filter((a) => {
      let r = by(S.requests, a.request);
      return (
        (!evid || a.revisions.length) &&
        (filter === "All" ||
          (filter === "Overdue" && overdue(a)) ||
          filter === a.status) &&
        match(
          r.title,
          r.question,
          a.id,
          dep(a.owner),
          a.revisions.at(-1)?.evidence || "",
        )
      );
    });
    return (
      list
        .map((a) =>
          evid && a.status === "Submitted"
            ? reviewRow(a)
            : role === "manager" && overdue(a)
              ? followupRow(a)
              : assigned(a),
        )
        .join("") || empty(emptyMsg)
    );
  }
  if (page === "matters") {
    return (
      S.matters
        .filter(
          (m) =>
            (filter === "All" ||
              (filter === "Open" && m.status !== "Closed") ||
              filter === m.status) &&
            match(m.title, m.id, m.owner),
        )
        .map(matterRow)
        .join("") || empty(emptyMsg)
    );
  }
  if (page === "packs") {
    return (
      S.packs
        .filter(
          (p) =>
            (filter === "All" || filter === p.status) &&
            match(p.title, p.period, p.contract),
        )
        .map((p) =>
          row(
            p.title + " · edition " + p.edition,
            p.period + " · " + p.digest.slice(0, 12),
            tag(p.status, statusColor(p.status)),
            "published",
            p.id,
            "report",
          ),
        )
        .join("") || empty(emptyMsg)
    );
  }
  if (page === "registry") {
    return (
      S.indicators
        .filter((i) => match(i.title, i.id, dep(i.owner)))
        .map((i) =>
          row(
            i.title,
            i.id + " · " + dep(i.owner) + " · " + i.unit,
            tag(i.aggregation),
            "indicator",
            i.id,
            "target",
          ),
        )
        .join("") || empty(emptyMsg)
    );
  }
  if (page === "projects") {
    return (
      S.projects
        .filter((p) => match(p.title, p.id, dep(p.owner)))
        .map((p) =>
          row(
            p.title,
            p.id + " · " + dep(p.owner),
            tag(
              S.requests.filter((r) => r.project === p.id).length + " requests",
            ),
            "projectDetail",
            p.id,
            "briefcase",
          ),
        )
        .join("") || empty(emptyMsg)
    );
  }
  if (page === "outbox") {
    return (
      S.messages
        .filter((m) => match(m.subject, name(m.recipient), m.record))
        .map((m) =>
          row(
            m.subject,
            name(m.recipient) + " · " + m.record + " · " + short(m.time),
            tag("Mail preview", "blue"),
            "message",
            m.id,
            "mail",
          ),
        )
        .join("") || empty("No notification previews yet.")
    );
  }
  return (
    S.audit
      .filter((e) => match(e.note, e.target, e.actor, e.after))
      .map((e) =>
        row(
          e.note,
          e.target +
            " · " +
            name(e.actor) +
            " · " +
            e.time.replace("T", " ").slice(0, 19),
          tag(e.after || "Recorded", statusColor(e.after)),
          "",
          "",
          "history",
        ),
      )
      .join("") || empty(emptyMsg)
  );
}
function listing() {
  let conf = {
    requests: [
      contributor() ? "My assignments" : "Contribution requests",
      "Each assignment has its own owner, deadline and review history.",
      [
        "All",
        "Overdue",
        "Requested",
        "Submitted",
        "Returned",
        "Verified",
        "Waived",
      ],
      role === "manager"
        ? btn("Request update", "newRequest", "", "primary", "plus")
        : "",
    ],
    evidence: [
      "Evidence review",
      "Inspect the cited revision, record your assessment or return an item for clarification.",
      ["All", "Submitted", "Returned", "Verified"],
      "",
    ],
    matters: [
      "Board matters",
      "Carry each resolution from its originating meeting to a verified closure decision.",
      ["All", "Open", "Verified", "Closed"],
      role === "manager"
        ? btn("Record matter", "newMatter", "", "primary", "plus")
        : "",
    ],
    registry: [
      "Indicator register",
      "Select a measure to inspect its definition, source, targets and contract weights.",
      ["All"],
      role === "manager"
        ? btn("Add indicator", "addIndicator", "", "", "plus") +
          btn("Issue Q1 returns", "issueQuarter", "", "primary", "send")
        : "",
    ],
    projects: [
      "Project portfolio",
      "Follow contributions and board commitments by project.",
      ["All"],
      role === "manager"
        ? btn("New project", "newProject", "", "primary", "plus")
        : "",
    ],
    packs: [
      "Reporting packs",
      "Open a frozen edition, inspect its approval record or export it for the meeting.",
      ["All", "Prepared", "Published"],
      role === "manager"
        ? btn("Prepare pack", "prepareForm", "", "primary", "report")
        : "",
    ],
    outbox: [
      "Notification previews",
      "Review simulated delivery without sending external mail. Outstanding assignments drive the reminder schedule.",
      ["All"],
      role === "manager"
        ? btn("Run reminders", "remind", "", "primary", "bell")
        : "",
    ],
    audit: [
      "Audit history",
      "Business decisions and transitions in this fictional workspace.",
      ["All"],
      "",
    ],
  }[page];
  return (
    head(conf[0], conf[1], conf[3]) +
    filters(conf[2], "Search " + conf[0].toLowerCase()) +
    '<section class="panel" id="list">' +
    listBody() +
    "</section>"
  );
}
function scores() {
  let c = snapshot(contract, period),
    live = period === "Q1 2027";
  const t = c.rows
    .map(
      (x) =>
        '<tr><td><button class="btn linkbtn" data-act="trace" data-arg="' +
        esc(x.id) +
        '">' +
        esc(x.title) +
        "</button></td><td>" +
        esc(x.actual ?? "—") +
        "</td><td>" +
        esc(x.target) +
        "</td><td>" +
        x.weight +
        "%</td><td>" +
        esc(x.score ?? "—") +
        "</td><td>" +
        tag(x.basis, statusColor(x.basis)) +
        "</td></tr>",
    )
    .join("");
  return (
    head(
      "Contract scorecards",
      "Inspect measurement coverage and trace a score to the result and rule used.",
      btn("Export Excel", "exportCard", "", "", "download"),
    ) +
    '<div class="filterbar"><select aria-label="Select contract" id="contract">' +
    opts(
      [
        ["CEO", "CEO performance contract"],
        ["Chair", "Board Chair contract"],
      ],
      contract,
    ) +
    '</select><select aria-label="Reporting period" id="period">' +
    opts(
      [
        ["Q4 2026", "Q4 2026 · Published"],
        ["Q1 2027", "Q1 2027 · Working return"],
      ],
      period,
    ) +
    '</select></div><div class="twocol"><section class="panel"><div class="sideby"><div class="donut" style="--p:' +
    c.coverage +
    '%"><b>' +
    c.coverage +
    '%</b></div><div><h2>Measured weight</h2><p class="sub">' +
    c.measured +
    " of " +
    c.total +
    ' contract weight points</p></div></div></section><section class="panel"><div class="slabel">Weighted score</div><div style="font-size:32px;font-weight:700">' +
    (c.score ?? "—") +
    ' <small>/ 6</small></div><p class="sub">' +
    (live
      ? "Working score includes proposed results."
      : "Published edition · " + esc(period)) +
    '</p></section></div><section class="panel sectiongap"><div class="panelhead"><h2>Indicator results</h2>' +
    tag(c.total - c.measured + "% unmeasured", "amber") +
    '</div><div class="tablewrap"><table><thead><tr><th>Indicator</th><th>Actual</th><th>Target</th><th>Weight</th><th>Score</th><th>Basis</th></tr></thead><tbody>' +
    t +
    "</tbody></table></div></section>" +
    trendPanel()
  );
}
function trendPanel() {
  const qs = ["Q1", "Q2", "Q3", "Q4"].map((q) => ({
    q,
    ...Reporting.card(S.indicators, contract, q),
  }));
  return (
    '<div class="sectiongap">' +
    panel(
      "2026 performance trend",
      '<p class="sub">Historical system ratings shown with their measured contract weight.</p><div class="trendgrid">' +
        qs
          .map(
            (x) =>
              '<div><span class="slabel">' +
              x.q +
              '</span><div class="trendval">' +
              (x.score === null ? "—" : x.score.toFixed(2)) +
              ' <small>/ 6</small></div><div class="coverage"><i style="width:' +
              x.coverage +
              '%"></i></div><span class="sub">' +
              x.coverage +
              "% measured</span></div>",
          )
          .join("") +
        "</div>",
    ) +
    "</div>"
  );
}
const tourSteps = [
  [
    "Request a contribution",
    "M&E Manager",
    "Create one request with an owner, due date and evidence requirement.",
    "newRequest",
  ],
  [
    "Respond as a department",
    "Department head",
    "Open an assignment, record the response and reference the evidence.",
    "tourRespond",
  ],
  [
    "Assess the evidence",
    "M&E Manager",
    "Inspect the cited revision. Verify it or return it with a question.",
    "tourReview",
  ],
  [
    "Close a board matter",
    "Executive delegate",
    "Close BM-014 using its verified checklist and a recorded decision.",
    "tourClose",
  ],
  [
    "Complete the quarterly return",
    "Engineering → M&E",
    "Issue the final studio inspection return, enter an actual and verify it.",
    "tourQuarter",
  ],
  [
    "Moderate the contract",
    "Contract evaluator",
    "Select the studio inspection result and agree its score or record an explicit gap.",
    "tourModerate",
  ],
  [
    "Publish a board pack",
    "M&E Manager → Executive delegate",
    "Prepare a frozen CEO edition, approve it as M&E, then switch to Executive for the second approval.",
    "tourPack",
  ],
];
function tour() {
  return (
    head(
      "Board walkthrough",
      "A repeatable meeting rehearsal. All users, results and evidence are fictional.",
      btn("Reset rehearsal", "resetForm", "", "", "reset"),
    ) +
    panel(
      "Presentation sequence",
      tourSteps
        .map(
          ([t, r, d, act], i) =>
            '<div class="tourrow"><span class="tournum">' +
            (i + 1) +
            "</span><div><strong>" +
            esc(t) +
            '</strong><div class="sub">' +
            esc(r) +
            " · " +
            esc(d) +
            "</div></div>" +
            btn("Open step", act, "", "small") +
            "</div>",
        )
        .join(""),
    ) +
    '<div class="sectiongap">' +
    panel(
      "Demonstration controls",
      '<p class="lead">The persona selector is available for presenting both sides of a hand-off. Each workspace starts on 17 March 2027. Advancing a day reevaluates reminders using the pilot calendar.</p><div class="actions sectiongap">' +
        btn("Advance pilot one day", "advance", "", "", "calendar") +
        btn("View notification previews", "nav", "outbox", "", "mail") +
        "</div>",
    ) +
    "</div>"
  );
}
function render() {
  if (!available().includes(page))
    page = contributor() ? "requests" : "overview";
  const links = available(),
    work = links.filter((x) =>
      ["overview", "requests", "evidence", "matters"].includes(x),
    ),
    performance = links.filter((x) =>
      ["scorecards", "projects", "registry", "packs"].includes(x),
    );
  const body =
    page === "overview"
      ? overview()
      : page === "scorecards"
        ? scores()
        : page === "tour"
          ? tour()
          : listing();
  $("root").innerHTML =
    '<div class="app"><div id="shade" class="screenshade" data-act="menu"></div><aside class="sidebar" id="side"><div class="brand"><span class="brandmark">' +
    icon("broadcast", 24) +
    '</span><div class="brandname"><span class="wordmark">ZBC</span><small>Performance workspace</small></div></div><nav class="nav" aria-label="Main"><span class="navlabel">Workspace</span>' +
    work
      .map((x) =>
        nav(x, contributor() && x === "requests" ? "My assignments" : ""),
      )
      .join("") +
    (performance.length
      ? '<span class="navlabel">Performance</span>' +
        performance.map((x) => nav(x)).join("")
      : "") +
    '<span class="navlabel">Activity</span>' +
    ["outbox", "audit"].map((x) => nav(x)).join("") +
    '</nav><div class="sidebarfoot">' +
    nav("tour") +
    '<span class="sidebottomtag">Fictional board demonstration</span></div></aside><main class="main"><header class="topbar"><div class="breadcrumbs"><button class="btn icononly mobilemenu" aria-label="Open navigation" data-act="menu">' +
    icon("menu") +
    '</button><span class="crumbextra">Workspace</span><span class="crumbextra">/</span><strong>' +
    esc(pages[page][0]) +
    '</strong></div><div class="topactions"><span class="pilotmark crumbextra">Fictional pilot</span>' +
    btn(name(role), "roles", "", "rolebtn", "user") +
    '</div></header><div class="content">' +
    body +
    "</div></main></div>";
}
function briefing() {
  if (contributor()) return;
  const late = S.assignments
    .filter(overdue)
    .sort((a, b) => a.due.localeCompare(b.due));
  const pending = S.assignments.filter((a) => a.status === "Submitted");
  const open = S.matters.filter((m) => m.status !== "Closed");
  const ready = open.filter((m) => m.status === "Verified");
  const decisions = [
    [late.length, "Overdue contribution", "Department follow-up", "clock"],
    [pending.length, "Evidence submission", "M&E assessment", "evidence"],
    [ready.length, "Verified board matter", "Closure decision", "matter"],
  ]
    .map(
      ([n, label, action, ic]) =>
        '<div class="brief-stat">' +
        icon(ic, 23) +
        "<b>" +
        n +
        "</b><strong>" +
        esc(n === 1 ? label : label + "s") +
        "</strong><small>" +
        esc(action) +
        "</small></div>",
    )
    .join("");
  const priority = late.length
    ? row(
        by(S.requests, late[0].request).title,
        name(late[0].owner) + " · due " + dateFmt(late[0].due),
        tag(daysLate(late[0]) + " days overdue", "amber"),
        "assignment",
        late[0].id,
        "clock",
      )
    : empty("All requests are within deadline.");
  const outcomes = open.length
    ? open.map(matterRow).join("")
    : empty("All board matters have closure decisions.");
  const cards = ["CEO", "Chair"]
    .map((c) => {
      const pack = published(c),
        p = pack.payload;
      return (
        '<article class="brief-score"><div class="scoreline"><h3>' +
        esc(c === "Chair" ? "Board Chair" : "CEO") +
        "</h3>" +
        tag(pack.period) +
        '</div><p class="brief-number">' +
        esc(p.score ?? "—") +
        ' <small>/ 6</small></p><div class="coverage"><i style="width:' +
        Number(p.coverage) +
        '%"></i></div><div class="scoreline"><strong>' +
        esc(p.coverage) +
        "% measured</strong><small>" +
        esc(100 - p.coverage) +
        "% unmeasured</small></div></article>"
      );
    })
    .join("");
  const slides = [
    [
      "Decisions to take",
      '<div class="brief-stats">' +
        decisions +
        "</div><h3>Oldest outstanding request</h3>" +
        priority +
        "<h3>Open board matters</h3>" +
        outcomes,
    ],
    [
      "Performance and coverage",
      '<p class="lead">Read each published score alongside the share of its contract weight supported by a measured result.</p><div class="brief-cards">' +
        cards +
        '</div><div class="brief-note">' +
        icon("info") +
        "<span>Scores use measured weights. A gap in coverage remains open for management review.</span></div>",
    ],
    [
      "Workload scenario",
      '<p class="lead">Estimate the time a team could release if scheduled reminders replaced manual follow-ups.</p><div class="formgrid">' +
        inp("chases", "Follow-ups per reporting cycle", "number", 40) +
        inp("minutes", "Minutes per follow-up", "number", 6) +
        '</div><div class="brief-estimate" id="saving" aria-live="polite"></div><p class="sub">Illustrative assumptions. Measure actual chasing time before and after the pilot.</p>',
    ],
  ];
  const content = slides
    .map(
      ([title, body], i) =>
        '<section class="brief-slide" data-slide="' +
        i +
        '"><div class="brief-eyebrow">Fictional board briefing · ' +
        esc(dateFmt(S.config.asOf)) +
        '</div><h3 class="slide-title">' +
        title +
        "</h3>" +
        body +
        "</section>",
    )
    .join("");
  dialog(
    "Management briefing",
    '<div class="brief-tabs" aria-label="Briefing sections">' +
      slides
        .map(([t], i) => btn(t, "briefSlide", String(i), "small"))
        .join("") +
      "</div>" +
      content +
      '<div class="brief-footer"><span id="brief-position" class="sub"></span><div class="actions">' +
      btn("Previous", "briefBack", "", "small") +
      btn("Next", "briefNext", "", "small primary") +
      btn("Print all", "print", "", "small", "file") +
      "</div></div>",
    "Presentation mode",
    { kind: "brief", slide: 0 },
  );
  document.querySelector(".dialog").classList.add("board-deck");
  setBriefSlide(0);
  savings();
}
function setBriefSlide(index) {
  if (modalContext?.kind !== "brief") return;
  const slides = [...document.querySelectorAll(".brief-slide")];
  const next = Math.max(0, Math.min(slides.length - 1, index));
  const focused = document.activeElement;
  modalContext.slide = next;
  slides.forEach((node, i) => (node.hidden = i !== next));
  document
    .querySelectorAll('[data-act="briefSlide"]')
    .forEach((button, i) =>
      button.setAttribute("aria-pressed", String(i === next)),
    );
  document.querySelector('[data-act="briefBack"]').disabled = next === 0;
  document.querySelector('[data-act="briefNext"]').disabled =
    next === slides.length - 1;
  if (focused?.disabled || focused?.closest(".brief-slide[hidden]"))
    document.querySelector('[data-act="briefSlide"][aria-pressed="true"]').focus();
  $("brief-position").textContent =
    "Section " + (next + 1) + " of " + slides.length;
}
function savings() {
  const values = ["chases", "minutes"].map(
    (k) => document.querySelector('[name="' + k + '"]').valueAsNumber,
  );
  const valid = values.every((v) => Number.isFinite(v) && v >= 0);
  $("saving").textContent = valid
    ? ((values[0] * values[1]) / 60).toFixed(1) +
      " hours per cycle · illustrative estimate"
    : "Enter a non-negative number for each assumption.";
}

function handoff(id, action) {
  const a = by(S.assignments, id);
  if (!a) return;
  const request = by(S.requests, a.request);
  const failed = a.status === "Returned",
    submitted = action === "submit";
  let next, controls;
  if (submitted) {
    next =
      "M&E owns the evidence assessment. Contributor reminders have stopped for this assignment.";
    controls = btn(
      "Present as reviewer",
      "presentReview",
      id,
      "primary",
      "evidence",
    );
  } else if (failed) {
    next =
      name(a.owner) +
      " owes the revised response. The reviewer’s question stays with this submission.";
    controls = btn(
      "Present as contributor",
      "asContributor",
      id,
      "primary",
      "user",
    );
  } else if (request.matter) {
    next =
      "The evidence is verified. The board matter stays open for the designated closer.";
    controls = btn(
      "Open board matter",
      "matterDetail",
      request.matter,
      "primary",
      "matter",
    );
  } else if (request.indicator) {
    const measure = by(S.indicators, request.indicator);
    const hasContract = Object.values(measure.weights).some((w) => w > 0);
    next = hasContract
      ? "The verified result is ready for contract moderation."
      : "The verified departmental result is recorded in the indicator registry.";
    controls = hasContract
      ? btn(
          "Present as evaluator",
          "presentModeration",
          measure.id,
          "primary",
          "score",
        )
      : btn("Open indicator", "indicator", measure.id, "primary", "target");
  } else {
    next =
      request.status === "Closed"
        ? "Every required contribution is resolved. The feedback request is closed."
        : request.resolved +
          " of " +
          request.required +
          " contributions are resolved. Remaining assignees still owe their responses.";
    controls = btn("Open requests", "nav", "requests", "primary", "requests");
  }
  const title = submitted
    ? "Response submitted"
    : failed
      ? "Clarification requested"
      : "Evidence verified";
  dialog(
    title,
    '<div class="handoff-summary"><span class="mark">' +
      icon(submitted ? "send" : failed ? "message" : "checkcircle") +
      "</span><div><strong>" +
      esc(request.title) +
      '</strong><p class="sub">' +
      esc(a.id) +
      " · revision " +
      a.revisions.length +
      "</p></div></div><h3>Who acts next?</h3><p>" +
      esc(next) +
      '</p><div class="dialogfoot">' +
      btn("Back to workspace", "dismiss") +
      controls +
      "</div>",
    "Workflow handoff",
  );
}
function newRequest() {
  let owners = ownerOpts()
    .map(
      ([id, title]) =>
        '<label class="tick"><input type="checkbox" name="owners" value="' +
        id +
        '" ' +
        (id === "engineering" ? "checked" : "") +
        ">" +
        esc(title) +
        "</label>",
    )
    .join("");
  dialog(
    "Request an update",
    form(
      "issue",
      inp("title", "Request title") +
        area("question", "What do you need?") +
        select("project", "Project", projectOpts()) +
        select("kind", "Contribution type", [
          ["Evidence", "Evidence reference"],
          ["Comment", "Management comment"],
          ["Figure", "Figure and explanation"],
        ]) +
        "<fieldset><legend>Contributors</legend>" +
        owners +
        "</fieldset>" +
        inp("due", "Due date", "date", S.config.asOf),
      "Send request",
    ),
    "New contribution",
  );
}
function assignment(id) {
  let a = by(S.assignments, id);
  if (!a) return;
  let r = by(S.requests, a.request),
    rev = a.revisions.at(-1);
  let meta =
    '<div class="tokens">' +
    tag(a.status, statusColor(a.status)) +
    tag(dep(a.owner)) +
    (overdue(a) ? tag(daysLate(a) + " days overdue", "amber") : "") +
    '</div><div class="detailbox"><strong>' +
    esc(r.question) +
    "</strong></div>" +
    kv("Assigned to", name(a.owner)) +
    kv("Due date", dateFmt(a.due)) +
    kv("Contribution", r.kind);
  if (r.required > 1 || r.status === "Closed")
    meta += kv(
      "Overall request",
      r.status +
        " · " +
        r.resolved +
        " of " +
        r.required +
        " contributions resolved",
    );
  if (a.waiver) meta += kv("Waiver reason", a.waiver);
  if (a.extensions.length)
    meta +=
      kv("Original deadline", dateFmt(a.originalDue)) +
      kv("Extension reason", a.extensions.at(-1).reason);
  if (rev)
    meta +=
      '<div class="sectionline"><h3>Submission · revision ' +
      rev.number +
      "</h3>" +
      tag(short(rev.time)) +
      "</div><p>" +
      esc(rev.comment) +
      "</p>" +
      (rev.actual !== null ? kv("Reported actual", rev.actual) : "") +
      (rev.evidence
        ? row(
            rev.evidence,
            "Evidence reference · revision " + rev.number,
            icon("right"),
            "evidenceDoc",
            a.id,
            "file",
          )
        : "") +
      (rev.selfRating ? kv("Self rating", rev.selfRating + " / 6") : "") +
      (rev.verdict
        ? kv("Assessment", rev.verdict) + kv("Reviewer note", rev.note)
        : "");
  if (a.revisions.length > 1)
    meta +=
      "<details><summary>Earlier revisions</summary>" +
      a.revisions
        .slice(0, -1)
        .map((x) =>
          kv(
            "Revision " + x.number,
            x.comment + " · " + x.verdict + " · " + x.note,
          ),
        )
        .join("") +
      "</details>";
  let controls = "";
  if (role === a.owner && outstanding(a)) {
    let draft = {};
    try {
      draft = JSON.parse(sessionStorage.getItem("draft:" + a.id) || "{}");
    } catch {}
    const fields =
      area("comment", "Your response", draft.comment || "") +
      (r.kind === "Figure" || r.kind === "Quarterly return"
        ? inp("actual", "Actual result", "number", draft.actual ?? "")
        : "") +
      (r.indicator
        ? select(
            "selfRating",
            "Self rating (optional)",
            [
              ["", "Select if applicable"],
              ...[1, 2, 3, 4, 5, 6].map((n) => [String(n), String(n)]),
            ],
            draft.selfRating || "",
          )
        : "") +
      inp(
        "evidence",
        "Evidence reference",
        "text",
        draft.evidence || "",
        ["Evidence", "Quarterly return"].includes(r.kind),
      ) +
      inp(
        "link",
        "Secure document URL (optional)",
        "url",
        draft.link || "",
        false,
      ) +
      '<p class="scope-note">Use a fictional reference for this rehearsal. A draft is kept for this browser tab.</p>';
    controls = form("submit", fields, "Submit for review", id);
  } else if (role === "manager" && a.status === "Submitted") {
    controls = form(
      "review",
      select("verdict", "Evidence assessment", [
        ["Verified", "Verified — accept evidence"],
        ["Partly supported", "Partly supported — request clarification"],
        ["Contradicted", "Contradicted — return to contributor"],
        ["Unverified", "Unverified — return to contributor"],
      ]) + area("note", "Assessment note or question"),
      "Record assessment",
      id,
    );
  } else if (outstanding(a) && role === "manager") {
    controls =
      '<div class="dialogfoot">' +
      btn("Extend deadline", "extendForm", id) +
      (!r.matter && !r.indicator ? btn("Waive", "waiveForm", id) : "") +
      btn("Present as contributor", "asContributor", id, "primary", "user") +
      "</div>";
  }
  dialog(r.title, meta + controls, a.id, { id, kind: "assignment" });
}
function evidenceDoc(id) {
  const a = by(S.assignments, id),
    r = a.revisions.at(-1);
  dialog(
    r.evidence,
    '<div class="tokens">' +
      tag("Fictional evidence", "blue") +
      tag("Revision " + r.number) +
      '</div><div class="detailbox"><p>' +
      esc(r.body || r.comment) +
      "</p></div>" +
      kv("Submitted by", name(r.by)) +
      kv("Received", dateFmt(r.time)) +
      (r.link && /^https:\/\//i.test(r.link)
        ? '<p><a target="_blank" rel="noopener noreferrer" href="' +
          esc(r.link) +
          '">Open referenced document</a></p>'
        : "") +
      '<div class="dialogfoot">' +
      btn("Back to submission", "assignment", id) +
      "</div>",
    "Evidence reference",
  );
}
function newMatter() {
  dialog(
    "Record a board matter",
    form(
      "matter",
      inp("title", "Matter title") +
        inp("meeting", "Originating meeting") +
        area("expectation", "Board expectation and evidence required") +
        select(
          "owner",
          "Responsible officer",
          ownerOpts().filter((x) => x[0] !== "guest"),
        ) +
        select("project", "Project", projectOpts()) +
        '<div class="formgrid">' +
        inp("due", "Response due", "date", S.config.asOf) +
        select(
          "risk",
          "Risk level",
          [
            ["Low", "Low"],
            ["Medium", "Medium"],
            ["High", "High"],
          ],
          "Medium",
        ) +
        '</div><p class="sub">Pilot closure authority: Executive delegate.</p>',
      "Assign matter",
    ),
    "Board secretariat",
  );
}
function matterDetail(id) {
  let m = by(S.matters, id),
    a = S.assignments.find((x) => x.request === m.request);
  let body =
    '<div class="tokens">' +
    tag(m.status, statusColor(m.status)) +
    tag(m.risk + " risk", "amber") +
    '</div><div class="detailbox"><span class="slabel">Board expectation</span><p>' +
    esc(m.expectation) +
    "</p></div>" +
    kv("Originating meeting", m.meeting) +
    kv("Responsible officer", name(m.owner)) +
    kv("Response due", dateFmt(m.due)) +
    kv("Closure authority", name(m.closer)) +
    (a
      ? row(
          "Supporting contribution",
          a.id + " · " + a.status,
          icon("right"),
          "assignment",
          a.id,
          "evidence",
        )
      : "");
  if (m.status === "Closed")
    body +=
      kv("Closure decision", m.decision) +
      kv("Closed by", name(m.closedBy)) +
      kv("Closed on", dateFmt(m.closedAt));
  if (m.status === "Verified")
    body +=
      role === m.closer
        ? form(
            "close",
            area("decision", "Closure decision"),
            "Confirm closure",
            id,
          )
        : '<div class="dialogfoot">' +
          btn("Present as designated closer", "asCloser", id, "primary") +
          "</div>";
  if (m.status === "Open")
    body +=
      '<p class="scope-note">This resolution carries forward until evidence is verified and the designated closer records a decision.</p>';
  dialog(m.title, body, m.id);
}
function trace(id) {
  const x = snapshot(contract, period).rows.find((r) => r.id === id),
    live = period === "Q1 2027";
  let b =
    kv(
      "Contract / period",
      (contract === "Chair" ? "Board Chair" : contract) + " · " + period,
    ) +
    kv(
      "Actual / target",
      (x.actual ?? "Missing") + " / " + (x.target ?? "Missing") + " " + x.unit,
    ) +
    kv("Direction", x.direction + " is better") +
    kv("Aggregation", x.aggregation) +
    kv("Period allowable variance", x.tolerance) +
    kv(
      "Performance thresholds",
      (x.threshold110 * 100).toFixed(0) +
        "% / " +
        (x.threshold130 * 100).toFixed(0) +
        "%",
    ) +
    kv("Proposed score", x.proposed ?? "Unrated") +
    kv("Current basis", x.basis) +
    kv("Current score", x.score ?? "Unrated") +
    kv("Source revision", x.result || "Awaiting verified return") +
    kv("Rule version", x.rule);
  if (x.result) {
    const a = S.assignments.find((a) => x.result.startsWith(a.id + "/"));
    const rev = a?.revisions.at(-1);
    if (rev?.selfRating)
      b += kv("Department self rating", rev.selfRating + " / 6");
    if (a)
      b += row(
        "Open supporting return",
        a.id,
        icon("right"),
        "assignment",
        a.id,
        "evidence",
      );
  }
  if (x.reason) b += kv("Decision reason", x.reason);
  if (live && role === "moderator")
    b += form(
      "rate",
      (x.actual !== null
        ? select(
            "score",
            "Agreed rating",
            [1, 2, 3, 4, 5, 6].map((n) => [String(n), String(n)]),
            String(x.proposed),
          )
        : '<p class="notice">This indicator has no verified actual. Approving a gap retains its weight as unmeasured.</p>') +
        area("reason", "Moderation reason"),
      x.actual !== null ? "Agree rating" : "Approve measurement gap",
      id,
      { basis: x.actual !== null ? "Agreed" : "Gap", contract },
    );
  dialog(x.title, b, "Calculation trace · " + x.id);
}
function indicator(id) {
  let i = by(S.indicators, id);
  const historical = Reporting.evaluate(i, "FY");
  let b =
    kv("Owner", name(i.owner)) +
    kv("Unit", i.unit) +
    kv("Direction", i.direction + " is better") +
    kv("Aggregation", i.aggregation) +
    kv("Annual target", i.annualTarget) +
    kv("Means of verification", i.source) +
    kv(
      "CEO / Board Chair weights",
      i.weights.CEO + "% / " + i.weights.Chair + "%",
    ) +
    '<div class="sectionline"><h3>Historical calculation explorer</h3></div><label class="field">Period<select id="calc-period">' +
    opts(
      ["Q1", "Q2", "Q3", "Q4", "H1", "YTD-Q3", "FY"].map((x) => [x, x]),
      "FY",
    ) +
    '</select></label><div id="calc-result"></div>';
  dialog(i.title, b, id, { kind: "indicator", id });
  showCalc(historical);
}
function showCalc(r) {
  $("calc-result").innerHTML =
    kv("System rating", r.score ?? "Unrated") +
    kv(
      "Actual / target",
      (r.actual ?? "Missing") + " / " + (r.target ?? "Missing"),
    ) +
    "<ul>" +
    r.trace.map((t) => "<li>" + esc(t) + "</li>").join("") +
    "</ul>" +
    (r.warning ? '<p class="notice">' + esc(r.warning) + "</p>" : "");
}
function projectDetail(id) {
  let p = by(S.projects, id),
    rr = S.requests.filter((r) => r.project === id);
  dialog(
    p.title,
    '<div class="detailbox">' +
      esc(p.goal) +
      "</div>" +
      kv("Lead department", dep(p.owner)) +
      rr
        .map((r) => {
          let a = S.assignments.find((x) => x.request === r.id);
          return a ? assigned(a) : "";
        })
        .join("") +
      (rr.length ? "" : empty("No contributions requested yet.")),
    id,
  );
}
function packDetail(id) {
  let p = by(S.packs, id),
    c = p.payload;
  let b =
    '<div class="tokens">' +
    tag(p.status, statusColor(p.status)) +
    tag("Fictional pilot") +
    "</div>" +
    kv("Reporting period", p.period) +
    kv("Contract", p.contract === "Chair" ? "Board Chair" : "CEO") +
    kv("Weighted score", (c.score ?? "Unrated") + " / 6") +
    kv("Measured contract weight", c.coverage + "%") +
    '<div class="tablewrap packtable"><table><thead><tr><th>Indicator</th><th>Score</th><th>Basis</th></tr></thead><tbody>' +
    c.rows
      .map(
        (x) =>
          "<tr><td>" +
          esc(x.title) +
          "</td><td>" +
          esc(x.score ?? "—") +
          "</td><td>" +
          esc(x.basis) +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>" +
    kv(
      "Approvals",
      p.approvals.map(name).join(" · ") || "Awaiting signatories",
    ) +
    kv("Edition", p.edition) +
    kv("Rule set", c.rule) +
    '<details><summary>Snapshot fingerprint</summary><p style="overflow-wrap:anywhere">' +
    esc(p.digest) +
    "</p></details>";
  if (p.previous)
    b += kv("Supersedes", p.previous) + kv("Correction reason", p.reason);
  if (p.status === "Published" && p.published)
    b += kv("Published", dateFmt(p.published));
  b +=
    '<div class="dialogfoot">' +
    btn("Excel", "exportPack", id, "", "download") +
    btn("Print / PDF", "print", "", "", "file");
  if (p.status === "Prepared" && ["manager", "executive"].includes(role)) {
    b += p.approvals.includes(role)
      ? btn("Switch signatory", "otherSigner", id, "primary")
      : btn("Approve frozen edition", "sign", id, "primary", "shield");
  }
  b += "</div>";
  dialog(p.title + " · edition " + p.edition, b, "Reporting pack", {
    kind: "pack",
    id,
  });
}
function exportRows(c, title) {
  const sheet = [
    ["Fictional pilot", title],
    ["Contract", c.contract],
    ["Period", c.period],
    ["Score", c.score],
    ["Measured weight (%)", c.coverage],
    [],
    [
      "Indicator",
      "Actual",
      "Target",
      "Weight (%)",
      "System rating",
      "Final rating",
      "Basis",
      "Result reference",
      "Decision reason",
    ],
    ...c.rows.map((x) => [
      x.title,
      x.actual ?? "",
      x.target,
      x.weight,
      x.proposed ?? "",
      x.score ?? "",
      x.basis,
      x.result || "",
      x.reason || "",
    ]),
  ];
  Reporting.excel(
    "ZBC-" + c.contract + "-" + c.period.replace(" ", "-") + ".xlsx",
    [{ name: "Scorecard", rows: sheet }],
  );
  notify("Excel report exported.");
}
function roles() {
  dialog(
    "Present as a participant",
    '<p class="lead">Choose a fictional persona. Each view follows its assignment and approval capabilities.</p>' +
      Object.entries(S.roles)
        .map(([id, [n, d]]) =>
          row(
            n,
            d,
            id === role ? tag("Current", "green") : icon("right"),
            "setRole",
            id,
            "user",
          ),
        )
        .join(""),
    "Presenter controls",
  );
}
async function cmd(act, d, options = {}) {
  if (busy) return null;
  busy = true;
  let f = document.querySelector("#business-form button[type=submit]");
  if (f) {
    f.disabled = true;
    f.dataset.label = f.textContent;
    f.textContent = "Saving…";
  }
  let timer = setTimeout(() => notify("Opening the rehearsal engine…"), 650);
  try {
    let result = await Transport.command(act, d, crypto.randomUUID());
    S = result.state;
    role = result.role;
    clearTimeout(timer);
    if (options.close !== false) closeDialog();
    if (!available().includes(page))
      page = contributor() ? "requests" : "overview";
    render();
    if (options.message) notify(options.message);
    return result;
  } catch (e) {
    const msg = e.message || "Unable to save.";
    if ($("form-error")) $("form-error").textContent = msg;
    else notify(msg);
    return null;
  } finally {
    clearTimeout(timer);
    busy = false;
    if (f) {
      f.disabled = false;
      f.textContent = f.dataset.label;
    }
  }
}
async function asRole(to) {
  if (role === to) return true;
  return !!(await cmd("role", { role: to }));
}
async function handle(act, arg = "") {
  switch (act) {
    case "menu":
      $("side").classList.toggle("open");
      $("shade").classList.toggle("on");
      break;
    case "nav":
      go(arg);
      break;
    case "metric": {
      let [p, f] = arg.split("|");
      go(p, f);
      break;
    }
    case "dismiss":
      closeDialog();
      break;
    case "roles":
      roles();
      break;
    case "setRole":
      if (await asRole(arg)) {
        go(contributor() ? "requests" : "overview");
        notify("Presenting as " + name(arg));
      }
      break;
    case "followup": {
      const res = await cmd(
        "follow_up",
        { id: arg },
        { message: "Reminder preview ready for the assigned contributor." },
      );
      if (res) await handle("message", res.result);
      break;
    }
    case "briefSlide":
      setBriefSlide(Number(arg));
      break;
    case "briefNext":
      setBriefSlide(modalContext.slide + 1);
      break;
    case "briefBack":
      setBriefSlide(modalContext.slide - 1);
      break;
    case "presentReview":
      if (await asRole("manager")) {
        go("evidence", "Submitted");
        assignment(arg);
      }
      break;
    case "presentModeration":
      if (await asRole("moderator")) {
        contract = by(S.indicators, arg).weights.CEO > 0 ? "CEO" : "Chair";
        period = "Q1 2027";
        go("scorecards");
        trace(arg);
      }
      break;
    case "newRequest":
      if (await asRole("manager")) newRequest();
      break;
    case "assignment":
      assignment(arg);
      break;
    case "evidenceDoc":
      evidenceDoc(arg);
      break;
    case "newMatter":
      newMatter();
      break;
    case "matterDetail":
      matterDetail(arg);
      break;
    case "projectDetail":
      projectDetail(arg);
      break;
    case "indicator":
      indicator(arg);
      break;
    case "trace":
      trace(arg);
      break;
    case "published":
      packDetail(arg);
      break;
    case "newProject":
      dialog(
        "New project",
        form(
          "project",
          inp("title", "Project name") +
            area("goal", "Intended outcome") +
            select(
              "owner",
              "Lead department",
              ownerOpts().filter((x) => x[0] !== "guest"),
            ),
          "Register project",
        ),
        "Project portfolio",
      );
      break;
    case "addIndicator":
      dialog(
        "Register a departmental measure",
        form(
          "register",
          inp("title", "Indicator name") +
            select(
              "owner",
              "Responsible department",
              ownerOpts().filter((x) => x[0] !== "guest"),
            ) +
            '<div class="formgrid">' +
            inp("unit", "Unit") +
            inp("baseline", "Baseline", "number") +
            inp("target", "Quarterly target", "number") +
            inp("alv", "Annual allowable variance", "number") +
            "</div>" +
            select("aggregation", "Aggregation", [
              ["Sum", "Sum"],
              ["Latest", "Latest"],
            ]) +
            select("direction", "Direction", [
              ["Higher", "Higher is better"],
              ["Lower", "Lower is better"],
            ]) +
            inp("source", "Means of verification") +
            '<p class="sub">Departmental measures join the reporting cycle with zero executive contract weight.</p>',
          "Register indicator",
        ),
        "Indicator registry",
      );
      break;
    case "waiveForm":
      dialog(
        "Waive this contribution",
        form(
          "waive",
          area("reason", "Reason for waiver"),
          "Record waiver",
          arg,
        ),
        arg,
      );
      break;
    case "brief":
      briefing();
      break;
    case "extendForm":
      dialog(
        "Extend deadline",
        form(
          "extend",
          inp("due", "New due date", "date", by(S.assignments, arg).due) +
            area("reason", "Reason for extension"),
          "Approve extension",
          arg,
        ),
        arg,
      );
      break;
    case "asContributor": {
      const a = by(S.assignments, arg);
      if (await asRole(a.owner)) {
        go("requests");
        assignment(arg);
      }
      break;
    }
    case "asCloser": {
      const m = by(S.matters, arg);
      if (await asRole(m.closer)) {
        go("matters");
        matterDetail(arg);
      }
      break;
    }
    case "approve":
      break;
    case "sign":
      if (
        await cmd(
          "approve",
          { id: arg },
          { message: "Approval recorded against the frozen edition." },
        )
      )
        packDetail(arg);
      break;
    case "otherSigner":
      if (await asRole(role === "executive" ? "manager" : "executive")) {
        go("packs");
        packDetail(arg);
      }
      break;
    case "print":
      document.body.classList.add("printmode");
      window.print();
      document.body.classList.remove("printmode");
      break;
    case "exportCard":
      exportRows(snapshot(contract, period), "Working or published scorecard");
      break;
    case "exportPack": {
      let p = by(S.packs, arg);
      exportRows(p.payload, "Edition " + p.edition + " / " + p.digest);
      break;
    }
    case "prepareForm":
      dialog(
        "Prepare a frozen pack",
        form(
          "prepare",
          select(
            "contract",
            "Performance contract",
            [
              ["CEO", "CEO"],
              ["Chair", "Board Chair"],
            ],
            contract,
          ) +
            inp(
              "reason",
              "Reason for corrected edition (if applicable)",
              "text",
              "",
              false,
            ) +
            '<p class="scope-note">Every measure must have an agreed rating or approved gap. Two distinct demo signatories approve the same snapshot.</p>',
          "Prepare Q1 edition",
        ),
        "Q1 2027",
      );
      break;
    case "issueQuarter":
      if (
        await cmd("quarter", {}, { message: "Outstanding Q1 return issued." })
      ) {
        go("requests");
      }
      break;
    case "remind":
      await cmd(
        "remind",
        {},
        {
          message:
            "Reminder previews evaluated. Duplicate intents are suppressed.",
        },
      );
      break;
    case "advance":
      if (await asRole("manager")) {
        await cmd(
          "advance",
          {},
          { message: "Pilot calendar advanced by one day." },
        );
        go("outbox");
      }
      break;
    case "message": {
      const m = by(S.messages, arg);
      dialog(
        "Email preview",
        '<div class="notice">Fictional delivery preview · no external email is sent.</div>' +
          kv("Recipient", name(m.recipient)) +
          kv("Subject", m.subject) +
          '<div class="detailbox">A workspace task needs your attention. Sign in to view the assignment and its deadline.</div>' +
          kv("Reference", m.record) +
          kv("Intent", m.key),
        "Notification",
      );
      break;
    }
    case "resetForm":
      dialog(
        "Reset this rehearsal?",
        '<p>This restores the fictional starting records for this presentation and clears changes made in this rehearsal.</p><div class="dialogfoot">' +
          btn("Keep rehearsal", "dismiss") +
          btn("Reset fictional data", "reset", "", "primary") +
          "</div>",
        "Presenter controls",
      );
      break;
    case "reset":
      if (
        await cmd(
          "reset",
          {},
          { message: "Fictional starting workspace restored." },
        )
      ) {
        for (let k of Object.keys(sessionStorage))
          if (k.startsWith("draft:")) sessionStorage.removeItem(k);
        go("overview");
      }
      break;
    case "tourRespond":
      if (await asRole("engineering")) {
        go("requests");
        let a = S.assignments.find(outstanding);
        if (a) assignment(a.id);
      }
      break;
    case "tourReview":
      if (await asRole("manager")) {
        go("evidence", "Submitted");
        let a = S.assignments.find((a) => a.status === "Submitted");
        if (a) assignment(a.id);
      }
      break;
    case "tourClose":
      if (await asRole("executive")) {
        go("matters");
        matterDetail("BM-014");
      }
      break;
    case "tourQuarter":
      if (await asRole("manager")) {
        if (!S.requests.find((r) => r.indicator === "KPI-01"))
          await cmd("quarter", {});
        let r = S.requests.find((r) => r.indicator === "KPI-01"),
          a = S.assignments.find((a) => a.request === r?.id);
        go("requests");
        if (a) assignment(a.id);
      }
      break;
    case "tourModerate":
      if (await asRole("moderator")) {
        period = "Q1 2027";
        contract = "CEO";
        go("scorecards");
        trace("KPI-01");
      }
      break;
    case "tourPack":
      if (await asRole("manager")) {
        go("packs");
        let p = S.packs.find(
          (p) => p.period === "Q1 2027" && p.contract === "CEO",
        );
        if (p) packDetail(p.id);
        else handle("prepareForm");
      }
      break;
  }
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-act]");
  if (b && !busy)
    handle(b.dataset.act, b.dataset.arg).catch((err) => notify(err.message));
  else if (e.target.classList.contains("overlay") && !busy) closeDialog();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !busy) closeDialog();
  if (
    modalContext?.kind === "brief" &&
    !e.target.closest("input,textarea,select")
  ) {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      setBriefSlide(modalContext.slide + (e.key === "ArrowRight" ? 1 : -1));
    }
  }
  if (e.key === "Tab" && modalContext) {
    let nodes = [
      ...document.querySelectorAll(
        ".dialog :is(button,input,textarea,select,a[href],summary)",
      ),
    ].filter((n) => !n.disabled && n.getClientRects().length);
    if (!nodes.length) return;
    if (e.shiftKey && document.activeElement === nodes[0]) {
      e.preventDefault();
      nodes.at(-1).focus();
    } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
      e.preventDefault();
      nodes[0].focus();
    }
  }
});
document.addEventListener("input", (e) => {
  if (modalContext?.kind === "brief") savings();
  if (e.target.id === "search") {
    search = e.target.value;
    $("list").innerHTML = listBody();
  }
  let f = e.target.closest('form[data-command="submit"]');
  if (f)
    sessionStorage.setItem(
      "draft:" + f.dataset.id,
      JSON.stringify(Object.fromEntries(new FormData(f))),
    );
});
document.addEventListener("change", (e) => {
  if (e.target.id === "filter") {
    filter = e.target.value;
    $("list").innerHTML = listBody();
  }
  if (e.target.id === "contract") {
    contract = e.target.value;
    render();
  }
  if (e.target.id === "period") {
    period = e.target.value;
    render();
  }
  if (e.target.id === "calc-period")
    showCalc(
      Reporting.evaluate(by(S.indicators, modalContext.id), e.target.value),
    );
});
document.addEventListener("submit", async (e) => {
  let f = e.target;
  if (f.id !== "business-form") return;
  e.preventDefault();
  let fd = new FormData(f),
    data = {
      ...Object.fromEntries(fd),
      ...JSON.parse(f.dataset.extra || "{}"),
    };
  if (f.dataset.id) data.id = f.dataset.id;
  if (f.dataset.command === "issue") data.owners = fd.getAll("owners");
  const act = f.dataset.command,
    result = await cmd(act, data, {
      message: {
        issue: "Contribution requested.",
        submit: "Response submitted for review.",
        review: "Assessment recorded.",
        matter: "Board matter registered.",
        close: "Matter closed. Decision recorded.",
        rate: "Moderation decision recorded.",
        prepare: "Frozen pack prepared.",
        extend: "Deadline extension recorded.",
        project: "Project registered.",
      }[act],
    });
  if (!result) return;
  if (act === "submit") sessionStorage.removeItem("draft:" + data.id);
  if (act === "submit" || act === "review") handoff(data.id, act);
  if (act === "issue") {
    go("requests");
  }
  if (act === "close") {
    go("matters");
    matterDetail(data.id);
  }
  if (act === "prepare") {
    go("packs");
    packDetail(result.result);
  }
  if (act === "matter") {
    go("matters");
    matterDetail(result.result);
  }
});
(async () => {
  try {
    let r = await Transport.load();
    S = r.state;
    role = r.role;
    page = location.hash.slice(1) || "overview";
    render();
  } catch (e) {
    $("root").innerHTML =
      '<div class="loading"><h1>Workspace unavailable</h1><p>' +
      esc(e.message) +
      '</p><button onclick="location.reload()">Retry</button></div>';
  }
})();
