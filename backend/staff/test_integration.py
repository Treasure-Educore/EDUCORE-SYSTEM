from django.contrib.auth import get_user_model
from django.test import TestCase

from core.testing import SchoolTestCase

from .models import Department, StaffProfile

User = get_user_model()


class StaffFrontendContractTests(SchoolTestCase, TestCase):
    def setUp(self):
        self.setUpSchool()
        self.dept = Department.objects.first()

    def payload(self, **extra):
        return {
            "full_name": "Pat Newhire",
            "email": "pat@example.com",
            "password": "Temp-pass-123",
            "role": "teacher",
            "department_id": str(self.dept.id),
            "subject_ids": [str(self.subject.id)],
            "extra": {"nationalId": "CM123", "qualification": "BEd"},
            **extra,
        }

    def test_create_then_detail_roundtrip_and_new_user_can_login(self):
        self.login_as(self.head_teacher)
        resp = self.client.post("/api/staff/", self.payload(), format="json")
        self.assertEqual(resp.status_code, 201)
        sid = resp.data["id"]
        detail = self.client.get(f"/api/staff/{sid}/").data
        self.assertEqual(detail["extra"]["nationalId"], "CM123")
        self.assertEqual(detail["subjectIds"], [str(self.subject.id)])
        self.assertEqual(detail["departmentId"], str(self.dept.id))
        self.assertEqual(detail["department"], self.dept.name)
        self.client.force_authenticate(user=None)
        login = self.client.post("/api/auth/login/", {"email": "pat@example.com", "password": "Temp-pass-123"}, format="json")
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.data["role"], "teacher")

    def test_duplicate_email_is_400_not_500(self):
        self.login_as(self.admin)
        self.assertEqual(self.client.post("/api/staff/", self.payload(), format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/staff/", self.payload(), format="json").status_code, 400)

    def test_patch_returns_detail_and_blocks_email_clash(self):
        self.login_as(self.admin)
        sid = self.client.post("/api/staff/", self.payload(), format="json").data["id"]
        resp = self.client.patch(f"/api/staff/{sid}/", {"status": "On Leave", "extra": {"address": "Gulu"}}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["status"], "On Leave")
        self.assertEqual(resp.data["extra"], {"address": "Gulu"})
        clash = self.client.patch(f"/api/staff/{sid}/", {"email": self.dos.email}, format="json")
        self.assertEqual(clash.status_code, 400)

    def test_delete_removes_login_and_blocks_self_delete(self):
        self.login_as(self.admin)
        sid = self.client.post("/api/staff/", self.payload(), format="json").data["id"]
        self.assertEqual(self.client.delete(f"/api/staff/{sid}/").status_code, 204)
        self.assertFalse(User.objects.filter(email="pat@example.com").exists())
        own = StaffProfile.objects.create(user=self.admin)
        self.assertEqual(self.client.delete(f"/api/staff/{own.id}/").status_code, 400)
        self.assertTrue(User.objects.filter(email=self.admin.email).exists())

    def test_teacher_cannot_write(self):
        self.login_as(self.teacher)
        self.assertEqual(self.client.post("/api/staff/", self.payload(), format="json").status_code, 403)

    def test_inactive_status_blocks_login_and_reactivation_restores_it(self):
        self.login_as(self.admin)
        sid = self.client.post("/api/staff/", self.payload(), format="json").data["id"]
        creds = {"email": "pat@example.com", "password": "Temp-pass-123"}
        self.client.patch(f"/api/staff/{sid}/", {"status": "Inactive"}, format="json")
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.post("/api/auth/login/", creds, format="json").status_code, 401)
        self.login_as(self.admin)
        self.client.patch(f"/api/staff/{sid}/", {"status": "Active"}, format="json")
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.post("/api/auth/login/", creds, format="json").status_code, 200)