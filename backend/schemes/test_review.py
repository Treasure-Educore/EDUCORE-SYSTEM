from django.test import TestCase

from core.testing import SchoolTestCase


class SubmissionReviewTests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()
        self.login_as(self.dos)

    def review(self, pk, **body):
        return self.client.patch(f"/api/submissions/{pk}/review/", body, format="json")

    def test_malformed_unknown_and_bad_status_are_clean_errors(self):
        self.assertEqual(self.review("garbage", status="Approved").status_code, 404)
        self.assertEqual(self.review("sow-00000000-0000-0000-0000-000000000000", status="Approved").status_code, 404)
        self.assertEqual(self.review("sow-not-a-uuid", status="Approved").status_code, 404)
        self.assertEqual(self.review("sow-00000000-0000-0000-0000-000000000000", status="Nonsense").status_code, 400)

    def test_teacher_cannot_review(self):
        self.login_as(self.teacher)
        self.assertEqual(self.review("sow-1", status="Approved").status_code, 403)