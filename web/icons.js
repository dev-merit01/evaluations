/* Local stroke icons keep controls readable without font or image requests. */
(function (root) {
  "use strict";
  const shapes = {
    overview:
      '<rect x="3" y="3" width="8" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/><rect x="14" y="11" width="7" height="10" rx="1.5"/>',
    request:
      '<rect x="4" y="5" width="16" height="16" rx="2"/><rect x="8" y="2.5" width="8" height="5" rx="1.5"/><path d="M8 12h8m-8 4h5"/>',
    evidence:
      '<path d="M13.5 2.5H6A2 2 0 0 0 4 4.5v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M13 3v6h6m-11 6 2.4 2.4 5-5"/>',
    score: '<path d="M3 20h18M6 16v-5m6 5V4m6 12V8"/>',
    matter:
      '<path d="M3 7.5 12 3l9 4.5-9 4.5zM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
    register:
      '<path d="M5 3h13a2 2 0 0 1 2 2v15H7a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1Zm-.5 14c.6-1.3 1.5-2 3-2H20M9 7h7m-7 4h5"/>',
    report: '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 13h8m-8 4h6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l3.5 2"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M7 3v4m10-4v4"/>',
    check: '<path d="m4.5 12.5 4.8 4.8L19.5 7"/>',
    checkcircle: '<circle cx="12" cy="12" r="9"/><path d="m7.8 12 3 3 5.5-6"/>',
    alert:
      '<path d="m10.8 3.8-8 14.1a1.4 1.4 0 0 0 1.2 2.1h16a1.4 1.4 0 0 0 1.2-2.1l-8-14.1a1.4 1.4 0 0 0-2.4 0Z"/><path d="M12 8.5v4.5m0 3h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>',
    plus: '<path d="M12 5v14m-7-7h14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    external:
      '<path d="M14 3h7v7m0-7-11 11m8 0v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
    send: '<path d="m21.5 2.5-6.8 19-3.5-8.7-8.7-3.5zM11.2 12.8 21 3"/>',
    inbox:
      '<path d="m3 13 3-9h12l3 9v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Zm3.5 11a3 3 0 0 0 5 0"/>',
    shield:
      '<path d="m12 2 8 3v6c0 5.5-4 8.8-8 11-4-2.2-8-5.5-8-11V5z"/><path d="m8.2 11.6 2.6 2.6 5-5"/>',
    user: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    users:
      '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1a6.5 6.5 0 0 1 13 0v1m.5-15a3.5 3.5 0 0 1 0 6.5m1 3c2 .5 4.5 2 4.5 5.5"/>',
    target:
      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    trend: '<path d="m3 17 6-6 4 4 8-9m-6 0h6v6"/>',
    pulse: '<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    reset: '<path d="M3 5v5h5"/><path d="M3.5 10a8.5 8.5 0 1 1 1.8 7"/>',
    history:
      '<path d="M3 5v5h5"/><path d="M3.5 10a8.5 8.5 0 1 1 1.8 7M12 7v5l3 2"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>',
    archive:
      '<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8m-9 4h4"/>',
    folder:
      '<path d="M3 7V5a1.5 1.5 0 0 1 1.5-1.5h5l2.5 3h7.5A1.5 1.5 0 0 1 21 8v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19z"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
    link: '<path d="m10 13 4-4m-5 7-2 2a4 4 0 0 1-5.5-5.5l5-5a4 4 0 0 1 5.5 0m0 2.5 2-2m1-3 2-2a4 4 0 0 1 5.5 5.5l-5 5a4 4 0 0 1-5.5 0" transform="translate(1 1) scale(.9)"/>',
    lock: '<rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
    file: '<path d="M5 3h9l5 5v13H5zM14 3v6h5m-11 4h8m-8 4h5"/>',
    edit: '<path d="m15 5 4 4M4 16l11.5-11.5a2.8 2.8 0 0 1 4 4L8 20l-5 1z"/>',
    play: '<path d="m7 4 13 8-13 8z"/>',
    presentation:
      '<rect x="3" y="3" width="18" height="13" rx="1.5"/><path d="M12 16v4m-4 2 4-2 4 2m-7-12 5 3-5 3z"/>',
    broadcast:
      '<circle cx="12" cy="12" r="1.7"/><path d="M8.5 7.5a6 6 0 0 0 0 9m7-9a6 6 0 0 1 0 9M5 4a10.5 10.5 0 0 0 0 16m14-16a10.5 10.5 0 0 1 0 16"/>',
    settings:
      '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="var(--surface,white)"/><circle cx="16" cy="12" r="2" fill="var(--surface,white)"/><circle cx="10" cy="18" r="2" fill="var(--surface,white)"/>',
    print: '<path d="M7 8V3h10v5m-10 9H4V9h16v8h-3M7 14h10v7H7zM16 11h1"/>',
    message: '<path d="M3 4h18v13H9l-6 4z"/><path d="M7 9h10m-10 4h7"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    briefcase:
      '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V4h8v3M2 12q10 5 20 0m-10 0v3"/>',
    book: '<path d="M2.5 4.5c3.5-1.5 6-.7 9.5 1.5 3.5-2.2 6-3 9.5-1.5v14c-3.5-1.5-6-.7-9.5 1.5-3.5-2.2-6-3-9.5-1.5zM12 6v14"/>',
    building: '<path d="m3 8 9-5 9 5zM5 11v6m5-6v6m4-6v6m5-6v6M3 20h18"/>',
  };
  const aliases = {
    home: "overview",
    dashboard: "overview",
    grid: "overview",
    activity: "pulse",
    tasks: "request",
    task: "request",
    requests: "request",
    assignment: "request",
    clipboard: "request",
    "clipboard-list": "request",
    verify: "evidence",
    "file-check": "evidence",
    review: "evidence",
    scorecards: "score",
    scorecard: "score",
    chart: "score",
    "bar-chart": "score",
    "bar-chart-3": "score",
    scores: "score",
    matters: "matter",
    board: "matter",
    layers: "matter",
    registry: "register",
    indicators: "target",
    indicator: "target",
    reports: "report",
    packs: "report",
    pack: "report",
    published: "checkcircle",
    success: "checkcircle",
    "check-circle": "checkcircle",
    "circle-check": "checkcircle",
    overdue: "clock",
    time: "clock",
    danger: "alert",
    warning: "alert",
    "triangle-alert": "alert",
    "alert-triangle": "alert",
    add: "plus",
    x: "close",
    "chevron-right": "right",
    "chevron-left": "left",
    "chevron-down": "down",
    "arrow-right": "arrow",
    "external-link": "external",
    email: "mail",
    notification: "bell",
    notifications: "bell",
    outbox: "send",
    people: "users",
    person: "user",
    profile: "user",
    growth: "trend",
    "trending-up": "trend",
    refresh: "reset",
    "refresh-cw": "reset",
    "rotate-ccw": "reset",
    audit: "history",
    log: "history",
    clockwise: "history",
    export: "download",
    share: "external",
    "link-2": "link",
    secure: "lock",
    "shield-check": "shield",
    preview: "eye",
    document: "file",
    "file-text": "file",
    pencil: "edit",
    demo: "presentation",
    tour: "play",
    radio: "broadcast",
    signal: "broadcast",
    preferences: "settings",
    guide: "book",
    help: "info",
    comment: "message",
    chat: "message",
    ministry: "building",
    "more-horizontal": "more",
    "more-vertical": "more",
    department: "building",
    portfolio: "briefcase",
    package: "archive",
  };
  root.icon = function icon(name, size = 18) {
    const key = String(name || "")
      .toLowerCase()
      .replace(/_/g, "-");
    const dimension = Number.isFinite(Number(size))
      ? Math.min(128, Math.max(8, Number(size)))
      : 18;
    const direct = Object.prototype.hasOwnProperty.call(shapes, key)
      ? key
      : aliases[key];
    const path = Object.prototype.hasOwnProperty.call(shapes, direct)
      ? shapes[direct]
      : shapes.file;
    return (
      '<svg width="' +
      dimension +
      '" height="' +
      dimension +
      '" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      path +
      "</svg>"
    );
  };
})(typeof window === "undefined" ? globalThis : window);
