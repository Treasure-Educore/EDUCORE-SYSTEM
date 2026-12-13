from django.core.management import call_command
from django.core.management.base import BaseCommand

FIXTURES = [
    "staff/fixtures/initial_data.json",
    "students/fixtures/initial_data.json",
    "marks/fixtures/initial_data.json",
    "timetable/fixtures/initial_data.json",
    "staff/fixtures/staff_users.json",
    "schemes/fixtures/initial_data.json",
]


class Command(BaseCommand):
    help = "Load demo data (departments, subjects, classes, students, terms, timetable, staff logins)."

    def handle(self, *args, **options):
        for fixture in FIXTURES:
            call_command("loaddata", fixture, verbosity=0)
            self.stdout.write(f"loaded {fixture}")
        self.stdout.write(self.style.SUCCESS(
            "Done. Demo logins: <name>@greenfield.edu, password Greenfield@2026 "
            "(see staff/fixtures/staff_users.json). Change these before any real deployment."
        ))