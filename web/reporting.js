/* Versioned, deterministic scoring and offline Excel export for the fictional pilot. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.Reporting = api;
})(typeof window === "undefined" ? null : window, function () {
  "use strict";

  const DEFAULT_RULES = Object.freeze({
    version: "PILOT-1",
    firstThreshold: 1.1,
    topThreshold: 1.3,
    fallbackAlv: 0.1,
  });
  const formatted = new Intl.NumberFormat("en", {
    maximumSignificantDigits: 15,
  });

  // Excel stores 15 significant decimal digits. Normalise each arithmetic result
  // to that precision before inclusive comparisons at the published boundaries.
  const precise = (n) => Number(n.toPrecision(15));
  const numeric = (v) => typeof v === "number" && Number.isFinite(v);
  const sum = (ns) =>
    ns.length ? precise(ns.reduce((a, b) => precise(a + b), 0)) : null;
  const show = (n) => (numeric(n) ? formatted.format(n) : "missing");
  const quarters = [0, 1, 2, 3];

  function periodWindow(period) {
    const single = /^Q([1-4])$/.exec(period);
    if (single) return [Number(single[1]) - 1];
    if (period === "H1") return [0, 1];
    if (period === "FY") return quarters;
    const ytd = /^YTD[- ]?Q?([1-4])$/.exec(period);
    if (ytd) return quarters.slice(0, Number(ytd[1]));
    throw new Error("Choose Q1–Q4, H1, FY or YTD-Q1–YTD-Q4.");
  }

  function applyRating(actual, target, tolerance, lower, rules) {
    if (lower) {
      if (actual > target) {
        const excess = precise(actual - target);
        return [
          excess <= tolerance ? 3 : 2,
          "Excess " +
            show(excess) +
            " against tolerance " +
            show(tolerance) +
            ".",
        ];
      }
      if (target <= 0) return [4, "Met a non-positive lower-is-better target."];
      const top = precise(target * precise(2 - rules.topThreshold));
      const first = precise(target * precise(2 - rules.firstThreshold));
      if (actual <= top)
        return [6, "At or below the top threshold of " + show(top) + "."];
      if (actual <= first)
        return [5, "At or below the first threshold of " + show(first) + "."];
      return [4, "At or below target."];
    }
    if (actual <= 0 && target > 0)
      return [1, "Non-positive actual against a positive target."];
    if (target <= 0)
      return [
        actual >= target ? 4 : 2,
        "Compared directly with a non-positive target.",
      ];
    const top = precise(target * rules.topThreshold);
    const first = precise(target * rules.firstThreshold);
    if (actual >= top)
      return [6, "At or above the top threshold of " + show(top) + "."];
    if (actual >= first)
      return [5, "At or above the first threshold of " + show(first) + "."];
    if (actual >= target) return [4, "Target met."];
    const shortfall = precise(target - actual);
    return [
      shortfall <= tolerance ? 3 : 2,
      "Shortfall " +
        show(shortfall) +
        " against tolerance " +
        show(tolerance) +
        ".",
    ];
  }

  function evaluate(indicator, period = "FY", options = {}) {
    const rules = Object.assign({}, DEFAULT_RULES, options);
    const offsets = periodWindow(period);
    const last = offsets[offsets.length - 1];
    const targets = indicator.targets || [];
    const actuals = indicator.actuals || [];
    const isSum = indicator.aggregation === "Sum";
    if (!isSum && indicator.aggregation !== "Latest")
      throw new Error("Unknown indicator aggregation.");
    if (!["Higher", "Lower"].includes(indicator.direction))
      throw new Error("Unknown indicator direction.");
    const annualTarget = indicator.annualTarget;
    const regular = (values) => {
      const present = offsets.map((index) => values[index]).filter(numeric);
      return isSum ? sum(present) : (present.at(-1) ?? null);
    };
    const target =
      period === "FY" && numeric(annualTarget)
        ? annualTarget
        : regular(targets);
    const actual = regular(actuals);
    const annualTolerance = numeric(indicator.alv)
      ? indicator.alv
      : numeric(annualTarget)
        ? precise(Math.abs(annualTarget) * rules.fallbackAlv)
        : 0;
    const tolerance = precise(
      annualTolerance * (isSum ? offsets.length / 4 : 1),
    );
    const missing = offsets.filter(
      (index) => numeric(targets[index]) && !numeric(actuals[index]),
    );
    const closingPresent = numeric(actuals[last]);
    const complete =
      numeric(target) &&
      numeric(actual) &&
      (period === "FY" || !isSum ? closingPresent : missing.length === 0);
    const warnings = [];
    if (period === "FY" && isSum && closingPresent && missing.length) {
      warnings.push(
        "Earlier targeted quarter missing (" +
          missing.map((i) => "Q" + (i + 1)).join(", ") +
          "). The template permits a full-year score when Q4 is present. Review before publication.",
      );
    }
    const trace = [
      "Rule " +
        rules.version +
        " · " +
        period +
        " · " +
        indicator.aggregation +
        " · " +
        indicator.direction +
        " is better.",
      "Quarter inputs (target / actual): " +
        offsets
          .map(
            (i) =>
              "Q" + (i + 1) + " " + show(targets[i]) + " / " + show(actuals[i]),
          )
          .join("; ") +
        ".",
      "Period target " + show(target) + ", actual " + show(actual) + ".",
      "Annual allowable variance " +
        show(annualTolerance) +
        (numeric(indicator.alv) ? " (specified)" : " (fallback)") +
        "; applied tolerance " +
        show(tolerance) +
        ".",
    ];
    let score = null;
    if (complete) {
      const [value, reason] = applyRating(
        actual,
        target,
        tolerance,
        indicator.direction === "Lower",
        rules,
      );
      score = value;
      trace.push(reason + " System rating " + score + " / 6.");
    } else {
      const reason = !numeric(target)
        ? "Target missing"
        : !numeric(actual)
          ? "No reported actual"
          : period === "FY" || !isSum
            ? "Closing quarter not reported"
            : "Targeted quarter missing";
      warnings.push(reason + ". Rating withheld.");
    }
    trace.push(...warnings);
    return {
      score,
      actual,
      target,
      tolerance,
      complete,
      trace,
      warning: warnings.join(" "),
      ruleVersion: rules.version,
    };
  }

  // Coverage is the share of eligible contract weight with a score for this period.
  // A provisional system score is always labelled separately from a human judgment.
  function card(indicators, contract, period = "FY", rules = {}) {
    const rows = indicators
      .filter((x) => numeric(x.weights?.[contract]) && x.weights[contract] > 0)
      .map((indicator) => {
        const result = evaluate(indicator, period, rules);
        return {
          id: indicator.id,
          title: indicator.title,
          indicator,
          weight: indicator.weights[contract],
          ...result,
        };
      });
    const measured = rows.filter((row) => numeric(row.score));
    const totalWeight = sum(rows.map((row) => row.weight)) || 0;
    const measuredWeight = sum(measured.map((row) => row.weight)) || 0;
    const weightedSum =
      sum(measured.map((row) => precise(row.weight * row.score))) || 0;
    return {
      score: measuredWeight ? precise(weightedSum / measuredWeight) : null,
      coverage: totalWeight ? precise((measuredWeight / totalWeight) * 100) : 0,
      measuredWeight,
      totalWeight,
      rows,
    };
  }

  // Minimal XLSX with explicit string cells. User text beginning with '=' stays
  // text even when the recipient opens the workbook in an office application.
  const encoder = new TextEncoder();
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const REL = "http://schemas.openxmlformats.org/package/2006/relationships";
  const DOC =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const MIME =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  function clean(value) {
    return String(value)
      .replace(
        /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,
        "",
      )
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function columnName(index) {
    let name = "";
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
      name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
  }
  function worksheet(rows) {
    const widths = [];
    const content = rows.map((row, index) => {
      const cells = row.map((value, col) => {
        widths[col] = Math.max(
          widths[col] || 12,
          Math.min(54, String(value ?? "").length + 3),
        );
        if (value == null) return "";
        const attrs =
          ' r="' +
          columnName(col) +
          (index + 1) +
          '"' +
          (index === 0 ? ' s="1"' : "");
        if (numeric(value)) return "<c" + attrs + "><v>" + value + "</v></c>";
        if (typeof value === "boolean")
          return "<c" + attrs + ' t="b"><v>' + Number(value) + "</v></c>";
        return (
          "<c" +
          attrs +
          ' t="inlineStr"><is><t xml:space="preserve">' +
          clean(value) +
          "</t></is></c>"
        );
      });
      return '<row r="' + (index + 1) + '">' + cells.join("") + "</row>";
    });
    const cols = widths.map(
      (width, i) =>
        '<col min="' +
        (i + 1) +
        '" max="' +
        (i + 1) +
        '" width="' +
        width +
        '" customWidth="1"/>',
    );
    return (
      XML +
      '<worksheet xmlns="' +
      MAIN +
      '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      (cols.length ? "<cols>" + cols.join("") + "</cols>" : "") +
      "<sheetData>" +
      content.join("") +
      "</sheetData></worksheet>"
    );
  }
  const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
    let crc = index;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    return crc >>> 0;
  });
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }
  // ZIP stored records (no compression) keep the offline presenter dependency-free.
  function zip(entries) {
    const local = [],
      directory = [];
    let offset = 0,
      centralLength = 0;
    for (const [file, content] of entries) {
      const name = encoder.encode(file),
        bytes = encoder.encode(content),
        crc = crc32(bytes);
      const head = new Uint8Array(30 + name.length),
        h = new DataView(head.buffer);
      h.setUint32(0, 0x04034b50, true);
      h.setUint16(4, 20, true);
      h.setUint16(12, 33, true);
      h.setUint32(14, crc, true);
      h.setUint32(18, bytes.length, true);
      h.setUint32(22, bytes.length, true);
      h.setUint16(26, name.length, true);
      head.set(name, 30);
      const record = new Uint8Array(46 + name.length),
        d = new DataView(record.buffer);
      d.setUint32(0, 0x02014b50, true);
      d.setUint16(4, 20, true);
      d.setUint16(6, 20, true);
      d.setUint16(14, 33, true);
      d.setUint32(16, crc, true);
      d.setUint32(20, bytes.length, true);
      d.setUint32(24, bytes.length, true);
      d.setUint16(28, name.length, true);
      d.setUint32(42, offset, true);
      record.set(name, 46);
      local.push(head, bytes);
      directory.push(record);
      offset += head.length + bytes.length;
      centralLength += record.length;
    }
    const end = new Uint8Array(22),
      footer = new DataView(end.buffer);
    footer.setUint32(0, 0x06054b50, true);
    footer.setUint16(8, entries.length, true);
    footer.setUint16(10, entries.length, true);
    footer.setUint32(12, centralLength, true);
    footer.setUint32(16, offset, true);
    const out = new Uint8Array(offset + centralLength + end.length);
    let position = 0;
    for (const arr of [...local, ...directory, end]) {
      out.set(arr, position);
      position += arr.length;
    }
    return out;
  }
  function workbook(sheets) {
    if (!Array.isArray(sheets))
      sheets = Object.entries(sheets).map(([name, rows]) => ({ name, rows }));
    if (!sheets.length) throw new Error("At least one sheet is required.");
    const used = new Set();
    const names = sheets.map(({ name }, index) => {
      let base =
        String(name || "Sheet " + (index + 1))
          .replace(/[\\/:?*\[\]]/g, " ")
          .replace(/^'+|'+$/g, "")
          .trim()
          .slice(0, 31) || "Sheet";
      let value = base;
      for (let suffix = 2; used.has(value.toLowerCase()); suffix++) {
        const tail = " " + suffix;
        value = base.slice(0, 31 - tail.length) + tail;
      }
      used.add(value.toLowerCase());
      return value;
    });
    const entries = [
      [
        "[Content_Types].xml",
        XML +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          sheets
            .map(
              (_, i) =>
                '<Override PartName="/xl/worksheets/sheet' +
                (i + 1) +
                '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
            )
            .join("") +
          "</Types>",
      ],
      [
        "_rels/.rels",
        XML +
          '<Relationships xmlns="' +
          REL +
          '"><Relationship Id="rId1" Type="' +
          DOC +
          '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      ],
      [
        "xl/workbook.xml",
        XML +
          '<workbook xmlns="' +
          MAIN +
          '" xmlns:r="' +
          DOC +
          '"><sheets>' +
          names
            .map(
              (name, i) =>
                '<sheet name="' +
                clean(name) +
                '" sheetId="' +
                (i + 1) +
                '" r:id="rId' +
                (i + 1) +
                '"/>',
            )
            .join("") +
          "</sheets></workbook>",
      ],
      [
        "xl/_rels/workbook.xml.rels",
        XML +
          '<Relationships xmlns="' +
          REL +
          '">' +
          sheets
            .map(
              (_, i) =>
                '<Relationship Id="rId' +
                (i + 1) +
                '" Type="' +
                DOC +
                '/worksheet" Target="worksheets/sheet' +
                (i + 1) +
                '.xml"/>',
            )
            .join("") +
          '<Relationship Id="style" Type="' +
          DOC +
          '/styles" Target="styles.xml"/></Relationships>',
      ],
      [
        "xl/styles.xml",
        XML +
          '<styleSheet xmlns="' +
          MAIN +
          '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF155542"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
      ],
      ...sheets.map((s, i) => [
        "xl/worksheets/sheet" + (i + 1) + ".xml",
        worksheet(s.rows),
      ]),
    ];
    return zip(entries);
  }
  function excel(filename, sheets) {
    const bytes = workbook(sheets);
    if (typeof document !== "undefined") {
      const url = URL.createObjectURL(new Blob([bytes], { type: MIME }));
      const link = document.createElement("a");
      link.href = url;
      link.download = /\.xlsx$/i.test(filename) ? filename : filename + ".xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    return bytes;
  }
  return Object.freeze({ evaluate, card, excel, workbook, DEFAULT_RULES });
});
