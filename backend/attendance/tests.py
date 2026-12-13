from datetime import timedelta

from django.test import TestCase
from django.utils import timezone

from core.testing import SchoolTestCase

from .models import AttendanceRecord


class AttendanceAPITests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()
        self.today = timezone.localdate().isoformat()

    def submit(self, records, date=None, stream=None):
        return self.client.post(
            "/api/attendance/submit/",
            {"streamId": str((stream or self.stream).id), "date": date or self.today, "records": records},
            format="json",
        )

    def test_unauthenticated_is_rejected(self):
        self.assertEqual(self.client.get("/api/attendance/").status_code, 401)

    def test_register_lists_unmarked_students_with_blank_status(self):
        self.login_as(self.teacher)
        resp = self.client.get(f"/api/attendance/?streamId={self.stream.id}&date={self.today}")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 2)
        self.assertTrue(all(row["status"] == "" for row in resp.data))

    def test_submit_creates_then_updates_without_duplicates(self):
        self.login_as(self.teacher)
        records = [
            {"studentId": str(self.s1.id), "status": "present"},
            {"studentId": str(self.s2.id), "status": "absent", "remarks": "sick"},
        ]
        self.assertEqual(self.submit(records).status_code, 200)
        records[1]["status"] = "late"
        self.assertEqual(self.submit(records).status_code, 200)
        self.assertEqual(AttendanceRecord.objects.count(), 2)
        self.assertEqual(AttendanceRecord.objects.get(student=self.s2).status, "late")
        self.assertEqual(AttendanceRecord.objects.get(student=self.s2).marked_by, self.teacher)

    def test_rejects_student_from_another_stream(self):
        self.login_as(self.teacher)
        resp = self.submit([{"studentId": str(self.outsider.id), "status": "present"}])
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(AttendanceRecord.objects.count(), 0)

    def test_rejects_future_date_and_bad_status(self):
        self.login_as(self.teacher)
        future = (timezone.localdate() + timedelta(days=1)).isoformat()
        rec = [{"studentId": str(self.s1.id), "status": "present"}]
        self.assertEqual(self.submit(rec, date=future).status_code, 400)
        self.assertEqual(self.submit([{"studentId": str(self.s1.id), "status": "sleeping"}]).status_code, 400)

    def test_bursar_cannot_mark_or_view(self):
        self.login_as(self.bursar)
        rec = [{"studentId": str(self.s1.id), "status": "present"}]
        self.assertEqual(self.submit(rec).status_code, 403)
        self.assertEqual(self.client.get(f"/api/attendance/?streamId={self.stream.id}").status_code, 403)

    def test_summary_percentages(self):
        self.login_as(self.teacher)
        for offset, status in ((0, "present"), (1, "absent"), (2, "late"), (3, "present")):
            day = (timezone.localdate() - timedelta(days=offset)).isoformat()
            self.submit([{"studentId": str(self.s1.id), "status": status}], date=day)
        resp = self.client.get(f"/api/attendance/summary/?streamId={self.stream.id}")
        self.assertEqual(resp.status_code, 200)
        row = next(r for r in resp.data if r["studentId"] == str(self.s1.id))
        self.assertEqual((row["present"], row["absent"], row["late"]), (2, 1, 1))
        self.assertEqual(row["attendancePercent"], 75.0)
        empty = next(r for r in resp.data if r["studentId"] == str(self.s2.id))
        self.assertIsNone(empty["attendancePercent"])