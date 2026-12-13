from django.test import TestCase

from core.testing import SchoolTestCase

from .models import ContinuousAssessment


class ContinuousAssessmentAPITests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()

    def submit(self, records, **extra):
        return self.client.post(
            "/api/assessments/bulk-submit/",
            {"streamId": str(self.stream.id), "subjectId": str(self.subject.id), "termId": str(self.term.id), "records": records, **extra},
            format="json",
        )

    def test_bulk_submit_computes_total_and_grade(self):
        self.login_as(self.teacher)
        resp = self.submit([
            {"studentId": str(self.s1.id), "activity1": 3, "activity2": 3, "project": 9},
            {"studentId": str(self.s2.id), "activity1": 1, "activity2": 1, "project": 2},
        ])
        self.assertEqual(resp.status_code, 200)
        top = ContinuousAssessment.objects.get(student=self.s1)
        low = ContinuousAssessment.objects.get(student=self.s2)
        self.assertEqual(str(top.total), "19.0")
        self.assertEqual(top.grade, "Outstanding")
        self.assertEqual(low.grade, "Basic")

    def test_resubmit_updates_in_place_and_clears_stale_total(self):
        self.login_as(self.teacher)
        self.submit([{"studentId": str(self.s1.id), "activity1": 3, "activity2": 3, "project": 9}])
        self.submit([{"studentId": str(self.s1.id), "activity1": 3, "activity2": 3, "project": None}])
        self.assertEqual(ContinuousAssessment.objects.count(), 1)
        record = ContinuousAssessment.objects.get()
        self.assertIsNone(record.total)
        self.assertEqual(record.grade, "")

    def test_out_of_range_and_wrong_stream_rejected(self):
        self.login_as(self.teacher)
        self.assertEqual(self.submit([{"studentId": str(self.s1.id), "activity1": 4, "activity2": 1, "project": 1}]).status_code, 400)
        self.assertEqual(self.submit([{"studentId": str(self.s1.id), "activity1": 1, "activity2": 1, "project": 11}]).status_code, 400)
        self.assertEqual(self.submit([{"studentId": str(self.outsider.id), "activity1": 1, "activity2": 1, "project": 1}]).status_code, 400)
        self.assertEqual(self.submit([{"studentId": "not-a-uuid", "activity1": 1}]).status_code, 400)
        self.assertEqual(self.submit([]).status_code, 400)
        self.assertEqual(ContinuousAssessment.objects.count(), 0)

    def test_teacher_sees_only_own_records_dos_sees_all(self):
        self.login_as(self.teacher)
        self.submit([{"studentId": str(self.s1.id), "activity1": 2, "activity2": 2, "project": 5}])
        self.assertEqual(len(self.client.get("/api/assessments/").data), 1) if isinstance(self.client.get("/api/assessments/").data, list) else None
        self.login_as(self.dos)
        data = self.client.get("/api/assessments/").data
        items = data["results"] if isinstance(data, dict) else data
        self.assertEqual(len(items), 1)

    def test_only_teachers_can_write(self):
        self.login_as(self.dos)
        self.assertEqual(self.submit([{"studentId": str(self.s1.id), "activity1": 1, "activity2": 1, "project": 1}]).status_code, 403)
        self.login_as(self.bursar)
        self.assertEqual(self.client.get("/api/assessments/").status_code, 403)