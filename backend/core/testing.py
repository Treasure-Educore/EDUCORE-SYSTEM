"""Shared fixtures for API tests."""
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from marks.models import Term
from staff.models import Department, Subject
from students.models import ClassLevel, Stream, Student


class SchoolTestCase:
    """Mixin: users for each role, one stream with two students, a current term."""

    def setUpSchool(self):
        User = get_user_model()
        self.client = APIClient()
        for role in ("admin", "head_teacher", "dos", "bursar", "teacher", "non_teaching"):
            setattr(
                self,
                role,
                User.objects.create_user(
                    email=f"{role}@example.com",
                    password="password123",
                    name=role.title(),
                    role=role,
                ),
            )
        self.level = ClassLevel.objects.create(name="S.1")
        self.stream = Stream.objects.create(class_level=self.level, name="A", academic_year="2026")
        self.other_stream = Stream.objects.create(class_level=self.level, name="B", academic_year="2026")
        self.s1 = self.make_student("Amara Okello")
        self.s2 = self.make_student("Brian Kato")
        self.outsider = self.make_student("Other Stream", stream=self.other_stream)
        self.term = Term.objects.create(name="Term 1", academic_year="2025/2026", is_current=True)
        department = Department.objects.create(name="Sciences")
        self.subject = Subject.objects.create(name="Biology", code="BIO", department=department)

    def make_student(self, name, stream=None):
        return Student.objects.create(
            full_name=name,
            date_of_birth="2012-01-01",
            gender="Female",
            parent_details="Parent - 0700 000 000",
            year_of_entry="2026",
            stream=stream or self.stream,
        )

    def login_as(self, user):
        self.client.force_authenticate(user=user)