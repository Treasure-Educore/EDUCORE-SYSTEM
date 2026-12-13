from django.utils import timezone
from rest_framework import serializers

from students.models import Stream, Student

from .models import AttendanceRecord

STATUS_VALUES = [choice[0] for choice in AttendanceRecord._meta.get_field("status").choices]


class AttendanceQuerySerializer(serializers.Serializer):
    streamId = serializers.PrimaryKeyRelatedField(
        queryset=Stream.objects.select_related("class_level"),
        source="stream",
    )
    date = serializers.DateField(required=False)

    def validate(self, attrs):
        attrs.setdefault("date", timezone.localdate())
        return attrs


class AttendanceEntrySerializer(serializers.Serializer):
    studentId = serializers.PrimaryKeyRelatedField(
        queryset=Student.objects.all(),
        source="student",
    )
    status = serializers.ChoiceField(choices=STATUS_VALUES)
    remarks = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")


class AttendanceSubmitSerializer(serializers.Serializer):
    streamId = serializers.PrimaryKeyRelatedField(
        queryset=Stream.objects.select_related("class_level"),
        source="stream",
    )
    date = serializers.DateField()
    records = AttendanceEntrySerializer(many=True, allow_empty=False)

    def validate_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Attendance cannot be marked for a future date.")
        return value

    def validate(self, attrs):
        stream = attrs["stream"]
        seen = set()
        for record in attrs["records"]:
            student = record["student"]
            if student.stream_id != stream.id:
                raise serializers.ValidationError(
                    {"records": f"Student {student.student_number} is not in {stream.display_name()}."}
                )
            if student.id in seen:
                raise serializers.ValidationError(
                    {"records": f"Student {student.student_number} appears more than once."}
                )
            seen.add(student.id)
        return attrs


class AttendanceSummaryQuerySerializer(serializers.Serializer):
    streamId = serializers.PrimaryKeyRelatedField(
        queryset=Stream.objects.select_related("class_level"),
        source="stream",
    )
    dateFrom = serializers.DateField(required=False)
    dateTo = serializers.DateField(required=False)

    def validate(self, attrs):
        date_from, date_to = attrs.get("dateFrom"), attrs.get("dateTo")
        if date_from and date_to and date_from > date_to:
            raise serializers.ValidationError("dateFrom must not be after dateTo.")
        return attrs