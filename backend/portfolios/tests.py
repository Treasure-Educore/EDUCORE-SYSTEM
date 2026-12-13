from django.test import TestCase

from core.testing import SchoolTestCase

from .models import PortfolioItem


class PortfolioAPITests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()

    def payload(self, **extra):
        return {
            "studentId": str(self.s1.id),
            "title": "Plant cell model",
            "type": "Project",
            "date": "2026-03-01",
            "score": "8.5",
            **extra,
        }

    def test_teacher_creates_and_filters(self):
        self.login_as(self.teacher)
        resp = self.client.post("/api/portfolios/", self.payload(), format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(PortfolioItem.objects.get().uploaded_by, self.teacher)
        self.client.post("/api/portfolios/", self.payload(studentId=str(self.s2.id), title="Other"), format="json")
        listing = self.client.get(f"/api/portfolios/?studentNumber={self.s1.student_number}")
        results = listing.data["results"] if isinstance(listing.data, dict) else listing.data
        self.assertEqual([r["title"] for r in results], ["Plant cell model"])

    def test_invalid_type_rejected(self):
        self.login_as(self.teacher)
        self.assertEqual(self.client.post("/api/portfolios/", self.payload(type="Doodle"), format="json").status_code, 400)

    def test_bursar_forbidden_anonymous_rejected(self):
        self.login_as(self.bursar)
        self.assertEqual(self.client.get("/api/portfolios/").status_code, 403)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get("/api/portfolios/").status_code, 401)