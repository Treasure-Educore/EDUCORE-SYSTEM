from django.db import models, transaction
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import RolePermission
from students.models import Student

from .models import AttendanceRecord
from .serializers import (
    AttendanceQuerySerializer,
    AttendanceSubmitSerializer,
    AttendanceSummaryQuerySerializer,
)


class CanMarkAttendance(RolePermission):
    allowed_roles = ("teacher", "dos", "admin", "head_teacher")


class CanViewAttendance(RolePermission):
    allowed_roles = ("teacher", "dos", "admin", "head_teacher", "non_teaching")


class AttendanceViewSet(viewsets.ViewSet):
    """
    GET  /api/attendance/?streamId=UUID&date=YYYY-MM-DD   register for a stream and day
    POST /api/attendance/submit/                          save a whole register
    GET  /api/attendance/summary/?streamId=UUID           per-student totals
    """

    def get_permissions(self):
        if self.action == "submit":
            return [CanMarkAttendance()]
        return [CanViewAttendance()]

    def list(self, request):
        query = AttendanceQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        stream = query.validated_data["stream"]
        date = query.validated_data["date"]

        students = Student.objects.filter(stream=stream, status="Active").order_by("student_number")
        records = {
            record.student_id: record
            for record in AttendanceRecord.objects.filter(stream=stream, date=date)
        }
        rows = []
        for student in students:
            record = records.get(student.id)
            rows.append(
                {
                    "studentId": str(student.id),
                    "studentNumber": student.student_number,
                    "name": student.full_name,
                    "status": record.status if record else "",
                    "remarks": record.remarks if record else "",
                }
            )
        return Response(rows)

    @action(detail=False, methods=["post"], url_path="submit")
    def submit(self, request):
        serializer = AttendanceSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            for record in data["records"]:
                AttendanceRecord.objects.update_or_create(
                    student=record["student"],
                    date=data["date"],
                    defaults={
                        "stream": data["stream"],
                        "status": record["status"],
                        "remarks": record["remarks"],
                        "marked_by": request.user,
                    },
                )
        return Response(
            {"detail": f'Attendance saved for {len(data["records"])} students.'},
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        query = AttendanceSummaryQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        stream = query.validated_data["stream"]

        records = AttendanceRecord.objects.filter(stream=stream)
        if query.validated_data.get("dateFrom"):
            records = records.filter(date__gte=query.validated_data["dateFrom"])
        if query.validated_data.get("dateTo"):
            records = records.filter(date__lte=query.validated_data["dateTo"])

        counts = {
            row["student"]: row
            for row in records.values("student").annotate(
                present=models.Count("id", filter=models.Q(status="present")),
                absent=models.Count("id", filter=models.Q(status="absent")),
                late=models.Count("id", filter=models.Q(status="late")),
            )
        }
        result = []
        for student in Student.objects.filter(stream=stream, status="Active").order_by("student_number"):
            row = counts.get(student.id, {})
            present, absent, late = row.get("present", 0), row.get("absent", 0), row.get("late", 0)
            days = present + absent + late
            result.append(
                {
                    "studentId": str(student.id),
                    "studentNumber": student.student_number,
                    "name": student.full_name,
                    "present": present,
                    "absent": absent,
                    "late": late,
                    "daysRecorded": days,
                    "attendancePercent": round((present + late) / days * 100, 1) if days else None,
                }
            )
        return Response(result)