from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from accounts.permissions import IsAdminOrHeadTeacherOrDOS

from .models import Period, TimetableSlot
from .serializers import (
	PeriodSerializer,
	TimetableSlotReadSerializer,
	TimetableSlotWriteSerializer,
)


class TimetableSlotViewSet(viewsets.ModelViewSet):
	serializer_class = TimetableSlotReadSerializer
	permission_classes = [IsAuthenticated]

	def get_queryset(self):
		qs = TimetableSlot.objects.select_related(
			"period", "stream__class_level", "subject", "teacher"
		).all()
		stream_id = self.request.query_params.get("streamId")
		teacher_id = self.request.query_params.get("teacherId")
		academic_year = self.request.query_params.get("year", "2025/2026")
		if stream_id:
			qs = qs.filter(stream_id=stream_id)
		if teacher_id:
			qs = qs.filter(teacher_id=teacher_id)
		return qs.filter(academic_year=academic_year)

	def get_serializer_class(self):
		if self.action in ("create", "update", "partial_update"):
			return TimetableSlotWriteSerializer
		return TimetableSlotReadSerializer

	def get_permissions(self):
		if self.action in ("list", "retrieve"):
			return [IsAuthenticated()]
		return [IsAdminOrHeadTeacherOrDOS()]


class PeriodViewSet(viewsets.ReadOnlyModelViewSet):
	queryset = Period.objects.all()
	serializer_class = PeriodSerializer
	permission_classes = [IsAuthenticated]