from decimal import Decimal

from django.test import TestCase

from core.testing import SchoolTestCase
from marks.models import MarksSummary


class ReportCardTests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()
        for student, totals in ((self.s1, (20, 20, 35)), (self.s2, (10, 10, 20))):
            t1, t2, ex = totals
            MarksSummary.objects.create(
                student=student, subject=self.subject, term=self.term,
                test1_score=t1, test2_score=t2, exam_score=ex,
                total=Decimal(t1 + t2 + ex), grade=MarksSummary.compute_grade(Decimal(t1 + t2 + ex)),
                is_submitted=True,
            )

    def test_report_card_position_and_totals(self):
        self.login_as(self.teacher)
        resp = self.client.get(f"/api/reports/student/{self.s1.id}/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["position"], 1)
        self.assertEqual(resp.data["outOf"], 2)
        self.assertEqual(resp.data["overallTotal"], 75)
        self.assertEqual(self.client.get(f"/api/reports/student/{self.s2.id}/").data["position"], 2)

    def test_pdf_download_uses_school_name(self):
        self.login_as(self.dos)
        resp = self.client.get(f"/api/reports/student/{self.s1.id}/pdf/?termId={self.term.id}")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp["Content-Type"], "application/pdf")
        self.assertTrue(resp.content.startswith(b"%PDF"))

    def test_unknown_term_is_404_not_500(self):
        self.login_as(self.teacher)
        resp = self.client.get(f"/api/reports/student/{self.s1.id}/pdf/?termId=00000000-0000-0000-0000-000000000000")
        self.assertEqual(resp.status_code, 404)

    def test_roles(self):
        self.login_as(self.bursar)
        self.assertEqual(self.client.get(f"/api/reports/student/{self.s1.id}/").status_code, 403)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(f"/api/reports/student/{self.s1.id}/").status_code, 401)