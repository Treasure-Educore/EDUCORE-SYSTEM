from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient


class AuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            email="t@example.com", password="password123", name="Tina", role="teacher"
        )

    def test_login_returns_tokens_and_role(self):
        resp = self.client.post("/api/auth/login/", {"email": "t@example.com", "password": "password123"}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["role"], "teacher")
        self.assertEqual(resp.data["name"], "Tina")
        self.assertIn("access", resp.data)

    def test_bad_password_rejected(self):
        resp = self.client.post("/api/auth/login/", {"email": "t@example.com", "password": "nope"}, format="json")
        self.assertEqual(resp.status_code, 401)

    def test_refresh_and_bearer_access(self):
        tokens = self.client.post("/api/auth/login/", {"email": "t@example.com", "password": "password123"}, format="json").data
        refreshed = self.client.post("/api/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")
        self.assertEqual(refreshed.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {refreshed.data['access']}")
        self.assertEqual(self.client.get("/api/subjects/").status_code, 200)

    def test_subjects_and_departments_require_login(self):
        self.assertEqual(self.client.get("/api/subjects/").status_code, 401)
        self.assertEqual(self.client.get("/api/departments/").status_code, 401)

    def test_superuser_must_be_admin_role(self):
        admin = get_user_model().objects.create_superuser(email="a@example.com", password="x", name="A")
        self.assertEqual(admin.role, "admin")