from django.test import TestCase

from core.testing import SchoolTestCase

from .models import Student


class StudentFrontendContractTests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()

    def payload(self, **extra):
        return {
            "full_name": "New Learner",
            "date_of_birth": "2012-05-01",
            "gender": "Female",
            "parent_details": "Jane Learner - 0700 111 222",
            "year_of_entry": "2026",
            "stream": str(self.stream.id),
            **extra,
        }

    def test_non_teaching_staff_can_register_and_edit_but_not_delete(self):
        self.login_as(self.non_teaching)
        created = self.client.post(
            "/api/students/",
            self.payload(extra={"guardians": [{"name": "Jane"}], "medical": {"bloodGroup": "O+"}}),
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        sid = created.data["id"]
        self.assertEqual(self.client.patch(f"/api/students/{sid}/", {"status": "Inactive"}, format="json").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/students/{sid}/").status_code, 403)

    def test_teacher_and_bursar_cannot_register(self):
        for user in (self.teacher, self.bursar):
            self.login_as(user)
            self.assertEqual(self.client.post("/api/students/", self.payload(), format="json").status_code, 403)

    def test_detail_returns_extra_and_ids(self):
        self.login_as(self.admin)
        sid = self.client.post("/api/students/", self.payload(extra={"medical": {"allergies": "Peanuts"}}), format="json").data["id"]
        detail = self.client.get(f"/api/students/{sid}/").data
        self.assertEqual(detail["extra"]["medical"]["allergies"], "Peanuts")
        self.assertEqual(detail["streamId"], str(self.stream.id))
        self.assertEqual(detail["fullName"], "New Learner")
        self.assertEqual(detail["dateOfBirth"], "2012-05-01")

    def test_extra_must_be_object_and_small(self):
        self.login_as(self.admin)
        self.assertEqual(self.client.post("/api/students/", self.payload(extra="nope"), format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/students/", self.payload(extra={"photo": "x" * 25000}), format="json").status_code, 400)

    def test_page_size_parameter(self):
        self.login_as(self.teacher)
        for i in range(30):
            self.make_student(f"Bulk {i}")
        self.assertEqual(len(self.client.get("/api/students/").data["results"]), 25)
        self.assertEqual(len(self.client.get("/api/students/?page_size=100").data["results"]), 33)

    def test_unauthenticated_rejected(self):
        self.assertEqual(self.client.get("/api/students/").status_code, 401)