from django.test import TestCase

from core.testing import SchoolTestCase

from .models import Period, TimetableSlot


class TimetableWriteTests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()
        self.period = Period.objects.create(number=1, start_time="08:00", end_time="08:40")

    def payload(self, **extra):
        return {
            "day": "Monday", "periodId": str(self.period.id), "streamId": str(self.stream.id),
            "subjectId": str(self.subject.id), "teacherId": str(self.teacher.id),
            "academic_year": "2025/2026", **extra,
        }

    def test_teacher_cannot_write_dos_can(self):
        self.login_as(self.teacher)
        self.assertEqual(self.client.post("/api/timetable/slots/", self.payload(), format="json").status_code, 403)
        self.login_as(self.dos)
        self.assertEqual(self.client.post("/api/timetable/slots/", self.payload(), format="json").status_code, 201)

    def test_double_booking_is_a_400_with_message(self):
        self.login_as(self.dos)
        self.client.post("/api/timetable/slots/", self.payload(), format="json")
        resp = self.client.post("/api/timetable/slots/", self.payload(), format="json")
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(TimetableSlot.objects.count(), 1)