from datetime import date
from decimal import Decimal

from django.test import TestCase

from core.testing import SchoolTestCase

from .models import Bursary, Expense, FeeBalance, FeeStructure, Payment
from .services import term_fee_totals


class FeesAPITests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()
        self.structure = FeeStructure.objects.create(
            stream=self.stream, term=self.term, amount_expected=Decimal("500000")
        )

    def pay(self, student, amount, **extra):
        return self.client.post(
            "/api/fees/payments/",
            {"studentId": str(student.id), "feeStructureId": str(self.structure.id), "amount": amount, **extra},
            format="json",
        )

    def test_payment_updates_balance_and_listing(self):
        self.login_as(self.bursar)
        resp = self.pay(self.s1, "200000", method="mobile")
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["amountPaid"], 200000)
        self.assertEqual(resp.data["outstanding"], 300000)
        self.assertEqual(Payment.objects.get().received_by, self.bursar)

        rows = self.client.get("/api/fees/").data
        by_number = {r["studentNumber"]: r for r in rows}
        self.assertEqual(by_number[self.s1.student_number]["outstanding"], 300000)
        self.assertEqual(by_number[self.s2.student_number]["outstanding"], 500000)

    def test_overpayment_and_non_positive_rejected(self):
        self.login_as(self.bursar)
        self.assertEqual(self.pay(self.s1, "500001").status_code, 400)
        self.assertEqual(self.pay(self.s1, "0").status_code, 400)
        self.assertEqual(self.pay(self.s1, "-5").status_code, 400)

    def test_structure_must_match_students_stream(self):
        self.login_as(self.bursar)
        self.assertEqual(self.pay(self.outsider, "1000").status_code, 400)

    def test_deleting_payment_restores_balance(self):
        self.login_as(self.bursar)
        self.pay(self.s1, "100000")
        Payment.objects.get().delete()
        self.assertEqual(FeeBalance.objects.get().outstanding, Decimal("500000"))

    def test_summary_counts_every_student_not_one_fee_per_stream(self):
        self.login_as(self.bursar)
        self.pay(self.s1, "500000")
        self.pay(self.s2, "100000")
        data = self.client.get("/api/fees/summary/").data
        self.assertEqual(data["totalExpected"], 1_000_000)  # 2 active students in stream
        self.assertEqual(data["totalCollected"], 600000)
        self.assertEqual(data["totalOutstanding"], 400000)
        self.assertEqual(data["studentsFullyPaid"], 1)
        self.assertEqual(data["studentsPending"], 1)  # includes students who never paid

    def test_no_term_gives_zero_totals(self):
        totals = term_fee_totals(None)
        self.assertEqual(totals["expected"], 0)

    def test_roles(self):
        self.login_as(self.teacher)
        self.assertEqual(self.client.get("/api/fees/").status_code, 403)
        self.login_as(self.head_teacher)
        self.assertEqual(self.client.get("/api/fees/").status_code, 200)
        self.assertEqual(self.pay(self.s1, "1000").status_code, 403)  # read-only role
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get("/api/fees/").status_code, 401)

    def test_fee_structure_crud_and_uniqueness(self):
        self.login_as(self.bursar)
        resp = self.client.post(
            "/api/fees/structures/",
            {"stream": str(self.other_stream.id), "term": str(self.term.id), "amount_expected": "450000"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        dup = self.client.post(
            "/api/fees/structures/",
            {"stream": str(self.stream.id), "term": str(self.term.id), "amount_expected": "1"},
            format="json",
        )
        self.assertEqual(dup.status_code, 400)

    def test_payment_history_filters_by_student(self):
        self.login_as(self.bursar)
        self.pay(self.s1, "1000")
        self.pay(self.s2, "2000")
        resp = self.client.get(f"/api/fees/payments/history/?studentNumber={self.s2.student_number}")
        self.assertEqual(len(resp.data), 1)

    def test_bursaries(self):
        self.login_as(self.bursar)
        resp = self.client.post(
            "/api/fees/bursaries/",
            {"student": str(self.s1.id), "sponsor": "Rotary", "amount": "100000", "term": str(self.term.id)},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(Bursary.objects.count(), 1)

    def test_expenses_and_dashboard(self):
        self.login_as(self.bursar)
        resp = self.client.post(
            "/api/fees/expenses/",
            {"category": "utilities", "description": "Power", "amount": "75000", "date": date.today().isoformat()},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(Expense.objects.get().recorded_by, self.bursar)
        self.assertEqual(self.client.post("/api/fees/expenses/", {"description": "x", "amount": "-1", "date": "2026-01-01"}, format="json").status_code, 400)
        metrics = {m["label"]: m["value"] for m in self.client.get("/api/dashboard/").data["metrics"]}
        self.assertEqual(metrics["Monthly Expenses"], "UGX 75,000")
        self.login_as(self.teacher)
        self.assertEqual(self.client.get("/api/fees/expenses/").status_code, 403)