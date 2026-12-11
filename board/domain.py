"""Fictional board rehearsal. All business transitions run here in both delivery modes."""

import copy
import hashlib
import json
from datetime import date, timedelta
from decimal import Decimal
from uuid import uuid4

ROLES = {
    "manager": ("M&E Manager", "Monitoring & Evaluation"),
    "engineering": ("Head of Engineering", "Engineering"),
    "programming": ("Head of Programming", "Programming"),
    "training": ("Head of Training", "Training"),
    "records": ("Head of Records", "Records"),
    "guest": ("External contributor", "Partner"),
    "moderator": ("Contract evaluator", "Moderation"),
    "executive": ("Executive delegate", "Executive"),
}
DEPARTMENTS = ["engineering", "programming", "training", "records", "guest"]
CONFIG = {
    "asOf": "2027-03-17",
    "ruleVersion": "Pilot 1.0",
    "calendarVersion": "Pilot calendar 1",
    "holidays": [],
    "entryOffset": 10,
    "reviewOffset": 15,
    "remindBefore": 3,
    "escalateAfter": 2,
    "bonus": 1.10,
    "stretch": 1.30,
    "defaultAlv": 0.10,
}


class RuleError(ValueError):
    pass


def check(ok, message):
    if not ok:
        raise RuleError(message)


def uid(prefix):
    return prefix + "-" + uuid4().hex[:8].upper()


def find(rows, key):
    for row in rows:
        if row["id"] == key:
            return row
    raise RuleError("This record is unavailable.")


def required(data, key, length=1500):
    value = data.get(key, "")
    check(
        isinstance(value, str) and 0 < len(value.strip()) <= length,
        "Enter a valid " + key + ".",
    )
    return value.strip()


def timestamp(state):
    return (
        state["config"]["asOf"]
        + "T09:"
        + str((len(state["audit"]) // 60) % 60).zfill(2)
        + ":"
        + str(len(state["audit"]) % 60).zfill(2)
        + "+02:00"
    )


def audit(s, role, target, before, after, note):
    s["audit"].insert(
        0,
        dict(
            id=uid("EV"),
            actor=role,
            target=target,
            before=before,
            after=after,
            note=note,
            time=timestamp(s),
        ),
    )


def notify(s, recipient, assignment, event, key=None):
    key = key or uid("INT")
    existing = next((m for m in s["messages"] if m["key"] == key), None)
    if existing:
        return existing["id"], False
    s["messages"].insert(
        0,
        dict(
            id=uid("MSG"),
            key=key,
            recipient=recipient,
            record=assignment,
            subject=event,
            status="Preview",
            time=timestamp(s),
        ),
    )
    return s["messages"][0]["id"], True


def workday(start, offset, config):
    day = date.fromisoformat(start)
    while offset:
        day += timedelta(days=1)
        if day.weekday() < 5 and day.isoformat() not in config["holidays"]:
            offset -= 1
    return day.isoformat()


def build_seed():
    cfg = copy.deepcopy(CONFIG)
    s = dict(
        config=cfg,
        requests=[],
        assignments=[],
        matters=[],
        indicators=[],
        ratings=[],
        packs=[],
        audit=[],
        messages=[],
        periods=[],
        projects=[],
    )
    s["projects"] = [
        dict(id=p, title=t, owner=o, goal=g)
        for p, t, o, g in [
            (
                "PR-01",
                "Studio access programme",
                "engineering",
                "Verify that production spaces meet the fictional pilot access checklist.",
            ),
            (
                "PR-02",
                "Regional voices",
                "programming",
                "Measure the reach and usefulness of regional programming.",
            ),
            (
                "PR-03",
                "Skills and archives",
                "training",
                "Verify training delivery and preservation of broadcast material.",
            ),
        ]
    ]
    for i, (title, owner, project, due, status, kind, proof) in enumerate(
        [
            (
                "Studio maintenance return",
                "engineering",
                "PR-01",
                "2027-03-12",
                "Requested",
                "Figure",
                "",
            ),
            (
                "Regional outreach update",
                "programming",
                "PR-02",
                "2027-03-15",
                "Requested",
                "Comment",
                "",
            ),
            (
                "Regional workshop register",
                "training",
                "PR-03",
                "2027-03-19",
                "Submitted",
                "Evidence",
                "Regional workshop attendance register",
            ),
            (
                "Transmission test log",
                "engineering",
                "PR-01",
                "2027-03-18",
                "Submitted",
                "Evidence",
                "Transmission inspection log",
            ),
            (
                "Archive access plan",
                "records",
                "PR-03",
                "2027-03-22",
                "Requested",
                "Evidence",
                "",
            ),
            (
                "Studio entrance inspection",
                "engineering",
                "PR-01",
                "2027-03-16",
                "Verified",
                "Evidence",
                "Signed entrance checklist",
            ),
        ],
        1,
    ):
        r = "RQ-%03d" % i
        a = "AS-%03d" % i
        s["requests"].append(
            dict(
                id=r,
                title=title,
                project=project,
                creator="manager",
                kind=kind,
                period="",
                indicator="",
                matter=("BM-021" if i == 5 else "BM-014" if i == 6 else ""),
                question="Please provide the "
                + title.lower()
                + " and its supporting reference.",
            )
        )
        rev = (
            []
            if not proof
            else [
                dict(
                    number=1,
                    by=owner,
                    time="2027-03-15T10:00:00+02:00",
                    comment="Pilot activity completed and checked against the reference.",
                    actual=None,
                    evidence=proof,
                    link="",
                    body="Fictional evidence record. The assigned team recorded the inspection or attendance and signed the completion register.",
                    verdict="Verified" if i == 6 else "",
                    note="Checklist supports the recorded outcome." if i == 6 else "",
                )
            ]
        )
        s["assignments"].append(
            dict(
                id=a,
                request=r,
                owner=owner,
                due=due,
                originalDue=due,
                extensions=[],
                status=status,
                revisions=rev,
            )
        )
    s["matters"] = [
        dict(
            id="BM-014",
            title="Studio access review",
            expectation="Confirm the studio entrance meets the agreed accessibility checklist.",
            owner="engineering",
            closer="executive",
            status="Verified",
            meeting="Programme oversight · 10 March",
            risk="Medium",
            priority="Normal",
            due="2027-03-20",
            project="PR-01",
            request="RQ-006",
            decision="",
        ),
        dict(
            id="BM-021",
            title="Archive access plan",
            expectation="Submit a documented access plan for the pilot archive.",
            owner="records",
            closer="executive",
            status="Open",
            meeting="Operations committee · 12 March",
            risk="Medium",
            priority="High",
            due="2027-03-22",
            project="PR-03",
            request="RQ-005",
            decision="",
        ),
    ]
    for idx, (title, agg, dr, unit, t, values, ceo, chair, owner) in enumerate(
        [
            (
                "Studio inspections",
                "Sum",
                "Higher",
                "inspections",
                20,
                [20, 22, 24, 24],
                25,
                20,
                "engineering",
            ),
            (
                "Regional radio features",
                "Sum",
                "Higher",
                "features",
                40,
                [40, 42, 45, 46],
                25,
                15,
                "programming",
            ),
            (
                "Service interruption",
                "Latest",
                "Lower",
                "minutes",
                80,
                [85, 78, 75, 73],
                20,
                10,
                "engineering",
            ),
            (
                "Archive cataloguing",
                "Latest",
                "Higher",
                "%",
                75,
                [60, 65, 70, None],
                10,
                30,
                "records",
            ),
            (
                "Audience comprehension",
                "Latest",
                "Higher",
                "%",
                70,
                [None, 62, 69, None],
                10,
                15,
                "programming",
            ),
            (
                "Staff workshops",
                "Sum",
                "Higher",
                "workshops",
                10,
                [10, 10, 10, 10],
                10,
                10,
                "training",
            ),
        ],
        1,
    ):
        s["indicators"].append(
            dict(
                id="KPI-%02d" % idx,
                title=title,
                aggregation=agg,
                direction=dr,
                unit=unit,
                annualTarget=t * 4 if agg == "Sum" else t,
                alv=t * 0.2 if agg == "Sum" else 5,
                targets=[t] * 4,
                actuals=values,
                weights={"CEO": ceo, "Chair": chair},
                owner=owner,
                source="Signed departmental return",
                baseline=t,
                periodActual=None,
                periodResult=None,
                version=1,
            )
        )
    # A partially moderated fictional rehearsal lets the board finish a cycle live.
    for i in s["indicators"][1:]:
        val = i["actuals"][3]
        if val is not None:
            rid = issue(
                s,
                dict(
                    title=i["title"],
                    question="Quarterly pilot return",
                    kind="Quarterly return",
                    project="PR-03",
                    owners=[i["owner"]],
                    due="2027-04-14",
                    indicator=i["id"],
                ),
                "manager",
            )
            a = next(a for a in s["assignments"] if a["request"] == rid)
            a["status"] = "Verified"
            a["revisions"] = [
                dict(
                    number=1,
                    by=i["owner"],
                    time="2027-03-16T10:00:00+02:00",
                    comment="Fictional early return for rehearsal.",
                    actual=val,
                    evidence="Signed pilot return",
                    link="",
                    body="Demo reference confirming the quarterly value.",
                    verdict="Verified",
                    note="Pilot return checked.",
                )
            ]
            i["periodResult"] = a["id"] + "/v1"
            i["periodActual"] = val
        for c in ("CEO", "Chair"):
            x = line(s, i, c, "Q1 2027")
            s["ratings"].append(
                dict(
                    id=uid("RT"),
                    indicator=i["id"],
                    contract=c,
                    period="Q1 2027",
                    result=i["periodResult"],
                    score=x["proposed"],
                    basis="Agreed" if val is not None else "Gap",
                    reason=(
                        "Fictional moderated return."
                        if val is not None
                        else "Research evidence pending."
                    ),
                    actor="moderator",
                    time="2027-03-16",
                )
            )
    for period in ["Q4 2026", "Q1 2027"]:
        s["periods"].append(
            dict(
                id=period,
                status="Published" if period.startswith("Q4") else "Open",
                end="2026-12-31" if period.startswith("Q4") else "2027-03-31",
            )
        )
    audit(
        s,
        "manager",
        "BM-014",
        "Submitted",
        "Verified",
        "Signed entrance checklist accepted. Closure assigned to executive delegate.",
    )
    for a in [row for row in s["assignments"] if row["id"] in ("AS-001", "AS-002")]:
        notify(s, a["owner"], a["id"], "Contribution due", "seed-" + a["id"])
    for c in ["CEO", "Chair"]:
        snap = make_snapshot(s, c, "Q4 2026")
        s["packs"].append(
            dict(
                id="PACK-" + c,
                title=c + " scorecard",
                contract=c,
                period="Q4 2026",
                status="Published",
                edition=1,
                payload=snap,
                digest=digest(snap),
                approvals=["manager", "executive"],
                published="2027-02-01",
                reason="",
                previous="",
            )
        )
    return s


def dec(value):
    return Decimal(str(value))


def rating(actual, target, tol, direction, cfg):
    if actual is None or target is None:
        return None
    a, t, v = map(dec, (actual, target, tol))
    b, m = dec(cfg["bonus"]), dec(cfg["stretch"])
    if direction == "Lower":
        if a > t:
            return 3 if a - t <= v else 2
        if t <= 0:
            return 4
        return 6 if a <= t * (2 - m) else 5 if a <= t * (2 - b) else 4
    if t > 0 and a <= 0:
        return 1
    if t <= 0:
        return 4 if a >= t else 2
    return (
        6
        if a >= t * m
        else 5 if a >= t * b else 4 if a >= t else 3 if t - a <= v else 2
    )


def line(s, i, c, period):
    historical = period == "Q4 2026"
    actual = i["actuals"][3] if historical else i["periodActual"]
    t = i["targets"][3 if historical else 0]
    base = (
        i["alv"]
        if i["alv"] is not None
        else abs(i["annualTarget"]) * s["config"]["defaultAlv"]
    )
    tol = base / 4 if i["aggregation"] == "Sum" else base
    proposal = rating(actual, t, tol, i["direction"], s["config"])
    judgement = (
        next(
            (
                r
                for r in reversed(s["ratings"])
                if r["indicator"] == i["id"]
                and r["contract"] == c
                and r["period"] == period
                and r["result"] == i["periodResult"]
            ),
            None,
        )
        if not historical
        else None
    )
    score = judgement["score"] if judgement else proposal
    return dict(
        id=i["id"],
        title=i["title"],
        unit=i["unit"],
        actual=actual,
        target=t,
        weight=i["weights"][c],
        score=score,
        proposed=proposal,
        basis=(
            "Agreed"
            if historical and score is not None
            else (
                "Gap"
                if historical
                else (
                    judgement["basis"]
                    if judgement
                    else "Proposed" if score is not None else "Unmeasured"
                )
            )
        ),
        reason=judgement["reason"] if judgement else "",
        source=i["source"],
        direction=i["direction"],
        aggregation=i["aggregation"],
        tolerance=tol,
        rule=s["config"]["ruleVersion"],
        result="Prior approved return" if historical else i["periodResult"],
        threshold110=s["config"]["bonus"],
        threshold130=s["config"]["stretch"],
    )


def make_snapshot(s, c, period):
    rows = [
        line(s, i, c, period) for i in s["indicators"] if i["weights"].get(c, 0) > 0
    ]
    total = sum(x["weight"] for x in rows)
    measured = sum(
        x["weight"] for x in rows if x["actual"] is not None and x["score"] is not None
    )
    value = (
        round(
            sum(
                x["weight"] * x["score"]
                for x in rows
                if x["actual"] is not None and x["score"] is not None
            )
            / measured,
            2,
        )
        if measured
        else None
    )
    return dict(
        contract=c,
        period=period,
        score=value,
        coverage=round(measured * 100 / total, 1) if total else 0,
        measured=measured,
        total=total,
        rows=rows,
        rule=s["config"]["ruleVersion"],
    )


def digest(obj):
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def issue(s, d, role):
    title = required(d, "title", 120)
    question = required(d, "question")
    due = required(d, "due", 10)
    date.fromisoformat(due)
    owners = d.get("owners", [])
    check(
        isinstance(owners, list)
        and owners
        and len(owners) <= 5
        and all(x in DEPARTMENTS for x in owners),
        "Select a contributor.",
    )
    owners = list(dict.fromkeys(owners))
    find(s["projects"], d["project"])
    if role != "manager":
        check(owners == [role], "You can assign within your own department only.")
    check(
        not d.get("matter") or not any(m["id"] == d["matter"] for m in s["matters"]),
        "Use the existing matter assignment.",
    )
    kind = d.get("kind", "Comment")
    check(
        kind in ("Comment", "Evidence", "Figure", "Quarterly return"),
        "Invalid contribution type.",
    )
    if kind == "Quarterly return":
        i = find(s["indicators"], d["indicator"])
        check(role == "manager" and owners == [i["owner"]], "Use the indicator owner.")
        check(
            not any(
                r["indicator"] == i["id"] and r["period"] == "Q1 2027"
                for r in s["requests"]
            ),
            "This indicator already has a quarterly request.",
        )
    r = dict(
        id=uid("RQ"),
        title=title,
        question=question,
        project=d["project"],
        creator=role,
        kind=kind,
        period="Q1 2027" if kind == "Quarterly return" else "",
        indicator=d.get("indicator", "") if kind == "Quarterly return" else "",
        matter=d.get("matter", ""),
    )
    s["requests"].insert(0, r)
    for owner in owners:
        a = dict(
            id=uid("AS"),
            owner=owner,
            request=r["id"],
            status="Requested",
            due=due,
            originalDue=due,
            extensions=[],
            revisions=[],
        )
        s["assignments"].insert(0, a)
        notify(s, owner, a["id"], "Contribution requested")
        audit(s, role, a["id"], "", "Requested", title)
    return r["id"]


def reminder_key(s, a):
    return f'{a["id"]}:{a["due"]}:{len(a["revisions"])}:{s["config"]["asOf"]}'


def queue_contributor_reminder(s, a):
    key = reminder_key(s, a) + ":remind"
    return notify(s, a["owner"], a["id"], "Contribution reminder", key)


def reminders(s):
    now = date.fromisoformat(s["config"]["asOf"])
    for a in s["assignments"]:
        if a["status"] not in ("Requested", "Returned"):
            continue
        days = (now - date.fromisoformat(a["due"])).days
        if days < -s["config"]["remindBefore"]:
            continue
        queue_contributor_reminder(s, a)
        if days >= s["config"]["escalateAfter"]:
            notify(s, "manager", a["id"], "Overdue contribution", reminder_key(s, a) + ":escalate")


def apply(s, role, action, d):
    check(role in ROLES, "Choose a valid demo role.")
    if action == "follow_up":
        check(role == "manager", "Only M&E can request this follow-up.")
        a = find(s["assignments"], d["id"])
        check(a["status"] in ("Requested", "Returned"), "The contributor has already responded.")
        message_id, created = queue_contributor_reminder(s, a)
        if created:
            audit(s, role, a["id"], a["status"], a["status"], "Targeted follow-up queued for the assigned contributor.")
        return message_id
    if action == "issue":
        check(
            role == "manager" or role in DEPARTMENTS[:-1],
            "Request creation is restricted.",
        )
        return issue(s, {**d, "matter": ""}, role)
    if action in ("submit", "review", "extend"):
        a = find(s["assignments"], d["id"])
        r = find(s["requests"], a["request"])
        before = a["status"]
        if action == "submit":
            check(
                a["owner"] == role and before in ("Requested", "Returned"),
                "Only the current assignee can submit an outstanding item.",
            )
            comment = required(d, "comment")
            evidence = str(d.get("evidence", "")).strip()[:240]
            link = str(d.get("link", "")).strip()[:1000]
            check(
                not link or link.startswith("https://"),
                "Use a secure https evidence link.",
            )
            if r["kind"] in ("Evidence", "Quarterly return"):
                check(evidence, "Add the evidence reference.")
            n = None
            if r["kind"] in ("Figure", "Quarterly return"):
                try:
                    n = float(d["actual"])
                except (KeyError, ValueError, TypeError):
                    raise RuleError("Enter a numeric actual. Zero is a valid result.")
                check(
                    -1e13 < n < 1e13, "Actual is outside the supported numeric range."
                )
            rev = dict(
                number=len(a["revisions"]) + 1,
                by=role,
                time=timestamp(s),
                comment=comment,
                evidence=evidence,
                link=link,
                actual=n,
                body="",
                verdict="",
                note="",
            )
            if r["indicator"] and d.get("selfRating"):
                self_score = int(d["selfRating"])
                check(1 <= self_score <= 6, "Self rating must be 1 to 6.")
                rev["selfRating"] = self_score
            a["revisions"].append(rev)
            a["status"] = "Submitted"
            notify(s, "manager", a["id"], "Evidence ready for review")
        elif action == "review":
            check(
                role == "manager" and before == "Submitted",
                "Only M&E can review a submitted revision.",
            )
            verdict = d.get("verdict")
            check(
                verdict
                in ("Verified", "Partly supported", "Contradicted", "Unverified"),
                "Choose a verdict.",
            )
            note = required(d, "note")
            rev = a["revisions"][-1]
            rev.update(
                verdict=verdict, note=note, reviewedBy=role, reviewedAt=timestamp(s)
            )
            a["status"] = "Verified" if verdict == "Verified" else "Returned"
            if verdict != "Verified":
                notify(s, a["owner"], a["id"], "Clarification requested")
            elif r["indicator"]:
                i = find(s["indicators"], r["indicator"])
                i["periodActual"] = rev["actual"]
                i["periodResult"] = a["id"] + "/v" + str(rev["number"])
                i["version"] += 1
            if r["matter"]:
                m = find(s["matters"], r["matter"])
                m["status"] = "Verified" if verdict == "Verified" else "Open"
                if verdict == "Verified":
                    notify(s, m["closer"], m["id"], "Matter ready for closure")
        else:
            check(
                role == "manager" and before in ("Requested", "Returned"),
                "Only outstanding assignments may be extended.",
            )
            new = required(d, "due", 10)
            check(
                date.fromisoformat(new) > date.fromisoformat(a["due"]),
                "Select a later deadline.",
            )
            note = required(d, "reason")
            a["extensions"].append(dict(old=a["due"], new=new, reason=note, actor=role))
            a["due"] = new
            notify(s, a["owner"], a["id"], "Deadline extended")
        audit(
            s,
            role,
            a["id"],
            before,
            a["status"],
            (d.get("note") or d.get("reason") or "Contribution submitted"),
        )
        return a["id"]
    if action == "waive":
        check(role == "manager", "The pilot waiver authority is M&E.")
        a = find(s["assignments"], d["id"])
        r = find(s["requests"], a["request"])
        check(
            not r["matter"]
            and not r["indicator"]
            and a["status"] in ("Requested", "Returned"),
            "Only an open feedback contribution may be waived.",
        )
        before = a["status"]
        a["status"] = "Waived"
        a["waiver"] = required(d, "reason")
        audit(s, role, a["id"], before, "Waived", a["waiver"])
        return a["id"]
    if action == "register":
        check(role == "manager", "Only M&E registers indicators.")
        owner = d.get("owner")
        check(owner in DEPARTMENTS[:-1], "Choose a department.")
        agg = d.get("aggregation")
        dr = d.get("direction")
        check(
            agg in ("Sum", "Latest") and dr in ("Higher", "Lower"),
            "Invalid calculation policy.",
        )
        target = float(d["target"])
        base = float(d["baseline"])
        tolerance = float(d["alv"])
        check(
            all(-1e13 < x < 1e13 for x in (target, base, tolerance)) and tolerance >= 0,
            "Check numeric definitions.",
        )
        key = uid("KPI")
        i = dict(
            id=key,
            title=required(d, "title", 100),
            aggregation=agg,
            direction=dr,
            unit=required(d, "unit", 40),
            annualTarget=target * 4 if agg == "Sum" else target,
            alv=tolerance,
            targets=[target] * 4,
            actuals=[None] * 4,
            weights={"CEO": 0, "Chair": 0},
            owner=owner,
            source=required(d, "source"),
            baseline=base,
            periodActual=None,
            periodResult=None,
            version=1,
        )
        s["indicators"].append(i)
        audit(
            s,
            role,
            key,
            "",
            "Registered",
            "Departmental measure. Contract weights require separate authorisation.",
        )
        return key
    if action == "project":
        check(role == "manager", "Only M&E creates projects.")
        owner = d.get("owner")
        check(owner in DEPARTMENTS[:-1], "Choose an internal lead.")
        pid = uid("PR")
        s["projects"].append(
            dict(
                id=pid,
                title=required(d, "title", 120),
                goal=required(d, "goal"),
                owner=owner,
            )
        )
        audit(s, role, pid, "", "Active", "Project registered")
        return pid
    if action == "matter":
        check(role == "manager", "M&E registers matters.")
        subject = required(d, "title", 120)
        exp = required(d, "expectation")
        meeting = required(d, "meeting", 120)
        mid = uid("BM")
        owner = d["owner"]
        check(owner in DEPARTMENTS[:-1], "Choose an internal owner.")
        rid = issue(
            s,
            dict(
                title=subject,
                question=exp,
                kind="Evidence",
                matter=mid,
                project=d["project"],
                owners=[owner],
                due=d["due"],
            ),
            role,
        )
        s["matters"].insert(
            0,
            dict(
                id=mid,
                title=subject,
                expectation=exp,
                owner=owner,
                closer="executive",
                status="Open",
                meeting=meeting,
                risk=d.get("risk", "Medium"),
                priority="Normal",
                due=d["due"],
                project=d["project"],
                request=rid,
                decision="",
            ),
        )
        audit(s, role, mid, "", "Open", "Resolution assigned")
        return mid
    if action == "close":
        m = find(s["matters"], d["id"])
        check(
            role == m["closer"] and m["status"] == "Verified",
            "Closure requires verified evidence and the designated closer.",
        )
        m.update(
            status="Closed",
            decision=required(d, "decision"),
            closedAt=timestamp(s),
            closedBy=role,
        )
        audit(s, role, m["id"], "Verified", "Closed", m["decision"])
        return m["id"]
    if action == "quarter":
        check(role == "manager", "Only M&E opens reporting requests.")
        count = 0
        for i in s["indicators"]:
            if all(
                line(s, i, c, "Q1 2027")["basis"] == "Gap" for c in ("CEO", "Chair")
            ):
                continue
            if any(
                r["indicator"] == i["id"] and r["period"] == "Q1 2027"
                for r in s["requests"]
            ):
                continue
            project = next(
                (p for p in s["projects"] if p["owner"] == i["owner"]),
                s["projects"][-1],
            )
            issue(
                s,
                dict(
                    title=i["title"],
                    question="Report the quarterly actual in "
                    + i["unit"]
                    + " and cite your evidence.",
                    due=workday("2027-03-31", s["config"]["entryOffset"], s["config"]),
                    project=project["id"],
                    owners=[i["owner"]],
                    indicator=i["id"],
                    kind="Quarterly return",
                ),
                role,
            )
            count += 1
        check(count, "All returns have already been issued.")
        return str(count)
    if action == "rate":
        check(
            role == "moderator",
            "Only the contract evaluator can record the moderation decision.",
        )
        i = find(s["indicators"], d["id"])
        c = d.get("contract")
        check(c in ("CEO", "Chair"), "Unknown contract.")
        gap = d.get("basis") == "Gap"
        check(
            (i["periodActual"] is None) if gap else (i["periodActual"] is not None),
            "A measurement gap requires missing data; agreeing a score requires a verified result.",
        )
        score = None if gap else int(d["score"])
        check(gap or 1 <= score <= 6, "Choose a score from 1 to 6.")
        n = dict(
            id=uid("RT"),
            indicator=i["id"],
            contract=c,
            period="Q1 2027",
            result=i["periodResult"],
            score=score,
            basis="Gap" if gap else "Agreed",
            reason=required(d, "reason"),
            actor=role,
            time=timestamp(s),
        )
        s["ratings"].append(n)
        audit(s, role, i["id"], "Review", n["basis"], n["reason"])
        return i["id"]
    if action == "prepare":
        check(role == "manager", "Only M&E prepares a reporting pack.")
        c = d.get("contract")
        check(c in ("CEO", "Chair"), "Unknown contract.")
        snap = make_snapshot(s, c, "Q1 2027")
        check(
            all(x["basis"] in ("Agreed", "Gap") for x in snap["rows"]),
            "Agree every rating or explicitly approve its measurement gap first.",
        )
        prev = [
            p for p in s["packs"] if p["contract"] == c and p["period"] == "Q1 2027"
        ]
        dg = digest(snap)
        check(
            not any(p["digest"] == dg for p in prev),
            "A pack already exists for this snapshot.",
        )
        reason = required(d, "reason") if prev else "First edition"
        p = dict(
            id=uid("PACK"),
            title=c + " scorecard",
            contract=c,
            period="Q1 2027",
            status="Prepared",
            edition=len(prev) + 1,
            payload=snap,
            digest=dg,
            approvals=[],
            published="",
            reason=reason,
            previous=prev[0]["id"] if prev else "",
        )
        s["packs"].insert(0, p)
        audit(s, role, p["id"], "", "Prepared", reason)
        return p["id"]
    if action == "approve":
        p = find(s["packs"], d["id"])
        check(
            p["status"] == "Prepared"
            and role in ("manager", "executive")
            and role not in p["approvals"],
            "A distinct authorised approver is required.",
        )
        check(
            digest(make_snapshot(s, p["contract"], p["period"])) == p["digest"],
            "The return changed. Prepare a new candidate before approval.",
        )
        p["approvals"].append(role)
        if len(p["approvals"]) == 2:
            p["status"] = "Published"
            p["published"] = s["config"]["asOf"]
        audit(
            s,
            role,
            p["id"],
            "Prepared",
            p["status"],
            "Signed snapshot " + p["digest"][:12],
        )
        return p["id"]
    if action in ("remind", "advance"):
        check(role == "manager", "M&E runs this demonstration.")
        if action == "advance":
            s["config"]["asOf"] = (
                date.fromisoformat(s["config"]["asOf"]) + timedelta(days=1)
            ).isoformat()
        reminders(s)
        audit(
            s,
            role,
            "OUTBOX",
            "",
            "Checked",
            "Evaluated outstanding assignments on the pilot calendar.",
        )
        return ""
    raise RuleError("Unknown action.")


def visible(s, role):
    check(role in ROLES, "Unknown role.")
    output = copy.deepcopy(s)
    if role in DEPARTMENTS:
        a = [x for x in output["assignments"] if x["owner"] == role]
        allowed = {x["request"] for x in a}
        ids = {x["id"] for x in a}
        output["assignments"] = a
        output["requests"] = [r for r in output["requests"] if r["id"] in allowed]
        output["projects"] = [
            p
            for p in output["projects"]
            if any(r["project"] == p["id"] for r in output["requests"])
        ]
        output["matters"] = []
        output["ratings"] = []
        output["packs"] = []
        output["indicators"] = []
        output["periods"] = []
        output["audit"] = [e for e in output["audit"] if e["target"] in ids]
        output["messages"] = [m for m in output["messages"] if m["recipient"] == role]
    else:
        output["cards"] = {c: make_snapshot(s, c, "Q1 2027") for c in ("CEO", "Chair")}
    for req in output["requests"]:
        group = [a for a in s["assignments"] if a["request"] == req["id"]]
        req["resolved"] = sum(a["status"] in ("Verified", "Waived") for a in group)
        req["required"] = len(group)
        req["status"] = "Closed" if group and req["resolved"] == len(group) else "Open"
    output["roles"] = ROLES
    return output
