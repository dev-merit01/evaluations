from uuid import uuid4
from django.test import TestCase
from .domain import (
    build_seed,
    visible,
    apply,
    RuleError,
    make_snapshot,
    digest,
    reminders,
    workday,
)


class WorkflowTests(TestCase):
    def setUp(self):
        self.s = build_seed()

    def run_action(self, role, action, **data):
        return apply(self.s, role, action, data)

    def test_independent_contributions_revision_and_waiver(self):
        rid = self.run_action(
            "manager",
            "issue",
            title="Pilot",
            question="Confirm scope",
            kind="Evidence",
            project="PR-01",
            owners=["engineering", "guest"],
            due="2027-03-15",
        )
        eng, guest = [
            next(
                a
                for a in self.s["assignments"]
                if a["request"] == rid and a["owner"] == o
            )
            for o in ["engineering", "guest"]
        ]
        for k in range(2):
            self.run_action(
                "engineering",
                "submit",
                id=eng["id"],
                evidence="Checklist",
                comment="Reviewed",
            )
            self.run_action(
                "manager",
                "review",
                id=eng["id"],
                note="Review recorded",
                verdict="Partly supported" if not k else "Verified",
            )
        self.assertEqual(len(eng["revisions"]), 2)
        reminders(self.s)
        n = len(self.s["messages"])
        reminders(self.s)
        self.assertEqual(n, len(self.s["messages"]))
        self.assertTrue(
            any(
                m["subject"] == "Contribution reminder" and m["record"] == guest["id"]
                for m in self.s["messages"]
            )
        )
        self.assertFalse(
            any(
                m["subject"] == "Contribution reminder" and m["record"] == eng["id"]
                for m in self.s["messages"]
            )
        )
        self.run_action(
            "manager", "waive", id=guest["id"], reason="Fictional director decision"
        )
        self.assertEqual(
            next(r for r in visible(self.s, "manager")["requests"] if r["id"] == rid)[
                "status"
            ],
            "Closed",
        )

    def test_targeted_followup_and_scheduled_reminder_share_one_intent(self):
        def follow_up(assignment):
            return self.run_action("manager", "follow_up", id=assignment)

        with self.assertRaises(RuleError):
            self.run_action("engineering", "follow_up", id="AS-001")
        first = follow_up("AS-001")
        audit_count = len(self.s["audit"])
        self.assertEqual(follow_up("AS-001"), first)
        self.assertEqual(len(self.s["audit"]), audit_count)
        reminders(self.s)
        second = follow_up("AS-002")
        messages = sorted(
            (m["record"], m["id"], m["recipient"]) for m in self.s["messages"]
            if m["subject"] == "Contribution reminder" and m["record"] in ("AS-001", "AS-002")
        )
        self.assertEqual(messages, [
            ("AS-001", first, "engineering"), ("AS-002", second, "programming"),
        ])
        self.run_action("engineering", "submit", id="AS-001", actual=0,
                        comment="Pilot response", evidence="Pilot register")
        with self.assertRaises(RuleError):
            follow_up("AS-001")

    def test_closure_and_guest_scope(self):
        with self.assertRaises(RuleError):
            self.run_action("manager", "close", id="BM-014", decision="Closed")
        with self.assertRaises(RuleError):
            self.run_action("executive", "close", id="BM-021", decision="Closed")
        self.run_action("executive", "close", id="BM-014", decision="Expectation met")
        g = visible(self.s, "guest")
        self.assertFalse(g["matters"] or g["packs"] or g["assignments"])

    def test_complete_reporting_cycle_and_revision(self):
        self.assertEqual(self.run_action("manager", "quarter"), "1")
        a = self.s["assignments"][0]
        self.run_action(
            "engineering",
            "submit",
            id=a["id"],
            actual=24,
            evidence="Checklist",
            comment="Inspection complete",
            selfRating=5,
        )
        self.run_action(
            "manager", "review", id=a["id"], verdict="Verified", note="Count reconciled"
        )
        with self.assertRaises(RuleError):
            self.run_action("manager", "prepare", contract="CEO")
        self.run_action(
            "moderator",
            "rate",
            id="KPI-01",
            contract="CEO",
            basis="Agreed",
            score=5,
            reason="Agreed at moderation",
        )
        pk = self.run_action("manager", "prepare", contract="CEO")
        self.run_action("manager", "approve", id=pk)
        with self.assertRaises(RuleError):
            self.run_action("manager", "approve", id=pk)
        self.run_action("executive", "approve", id=pk)
        p = self.s["packs"][0]
        self.assertEqual(p["status"], "Published")
        self.assertEqual(p["digest"], digest(p["payload"]))
        self.run_action(
            "moderator",
            "rate",
            id="KPI-01",
            contract="CEO",
            basis="Agreed",
            score=4,
            reason="Reconsidered",
        )
        self.run_action(
            "manager", "prepare", contract="CEO", reason="Approved correction"
        )
        self.assertEqual(self.s["packs"][0]["previous"], pk)
        self.assertEqual(p["digest"], digest(p["payload"]))

    def test_draft_changes_revoke_candidate(self):
        self.run_action(
            "moderator",
            "rate",
            id="KPI-01",
            contract="CEO",
            basis="Gap",
            reason="No completed return",
        )
        pk = self.run_action("manager", "prepare", contract="CEO")
        self.run_action("manager", "approve", id=pk)
        self.run_action(
            "moderator",
            "rate",
            id="KPI-01",
            contract="CEO",
            basis="Gap",
            reason="New supporting detail",
        )
        with self.assertRaises(RuleError):
            self.run_action("executive", "approve", id=pk)

    def test_calendar_and_departmental_growth(self):
        self.assertEqual(workday("2027-03-31", 10, self.s["config"]), "2027-04-14")
        self.run_action(
            "manager",
            "register",
            title="Pilot indicator",
            owner="training",
            aggregation="Sum",
            direction="Higher",
            target=5,
            baseline=2,
            alv=1,
            source="Attendance",
            unit="sessions",
        )
        self.assertEqual(len(self.s["indicators"]), 7)
        self.assertEqual(make_snapshot(self.s, "CEO", "Q1 2027")["total"], 100)
        self.assertEqual(self.run_action("manager", "quarter"), "2")


class ApiTests(TestCase):
    def test_revision_idempotency_and_session_scope(self):
        p = self.client.get("/api/state").json()
        k = str(uuid4())
        body = dict(action="advance", data={}, key=k, revision=p["revision"])
        first = self.client.post("/api/command", body, content_type="application/json")
        self.assertEqual(first.status_code, 200)
        again = self.client.post("/api/command", body, content_type="application/json")
        self.assertEqual(first.json()["revision"], again.json()["revision"])
        body["key"] = str(uuid4())
        self.assertEqual(
            self.client.post(
                "/api/command", body, content_type="application/json"
            ).status_code,
            409,
        )
        other = self.client_class().get("/api/state").json()
        self.assertEqual(other["state"]["config"]["asOf"], "2027-03-17")

    def test_role_permissions_and_reset(self):
        p = self.client.get("/api/state").json()

        def command(act, data):
            return self.client.post(
                "/api/command",
                dict(action=act, data=data, revision=p["revision"], key=str(uuid4())),
                content_type="application/json",
            )

        self.assertFalse(command("role", {"role": "guest"}).json()["state"]["packs"])
        self.assertEqual(
            command("close", {"id": "BM-014", "decision": "x"}).status_code, 400
        )
        self.assertEqual(command("reset", {}).json()["role"], "manager")
