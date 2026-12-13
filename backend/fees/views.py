from django.db import models
from rest_framework import generics, status, viewsets
from rest_framework.response import Response

from accounts.permissions import IsAdmin, IsBursar, IsHeadTeacher
from marks.models import Term
from students.models import Student

from .models import Bursary, Expense, FeeBalance, FeeStructure, Payment
from .serializers import (
    BursarySerializer,
    ExpenseSerializer,
    FeeRecordSerializer,
    FeeStructureSerializer,
    FeeSummarySerializer,
    PaymentCreateSerializer,
    PaymentSerializer,
)
from .services import term_fee_totals


def build_fee_record(student, fee_structure, balance=None):
    if fee_structure is None:
        total_expected = amount_paid = outstanding = 0
    else:
        total_expected = float(fee_structure.amount_expected)
        amount_paid = float(balance.amount_paid) if balance else 0
        outstanding = (
            float(balance.outstanding)
            if balance
            else float(fee_structure.amount_expected)
        )

    return {
        "studentId": str(student.id),
        "studentNumber": student.student_number,
        "studentName": student.full_name,
        "stream": student.stream.display_name() if student.stream else "",
        "totalExpected": total_expected,
        "amountPaid": amount_paid,
        "outstanding": outstanding,
    }


class FeeListView(generics.ListAPIView):
    """
    GET /api/fees/
    Returns FeeRecord rows for students in the requested or current term.
    """

    serializer_class = FeeRecordSerializer
    permission_classes = [IsBursar | IsAdmin | IsHeadTeacher]

    def get(self, request):
        term_id = request.query_params.get("termId")
        stream_id = request.query_params.get("streamId")
        search = request.query_params.get("search", "")

        if not term_id:
            current_term = Term.objects.filter(is_current=True).first()
            term_id = str(current_term.id) if current_term else None

        students_qs = Student.objects.select_related("stream__class_level").all()
        if stream_id:
            students_qs = students_qs.filter(stream_id=stream_id)
        if search:
            students_qs = students_qs.filter(
                models.Q(full_name__icontains=search)
                | models.Q(student_number__icontains=search)
            )

        result = []
        for student in students_qs.order_by("student_number"):
            fee_structure = None
            balance = None
            if student.stream_id and term_id:
                fee_structure = FeeStructure.objects.filter(
                    stream=student.stream,
                    term_id=term_id,
                ).first()
                if fee_structure:
                    balance = FeeBalance.objects.filter(
                        student=student,
                        fee_structure=fee_structure,
                    ).first()
            result.append(build_fee_record(student, fee_structure, balance))

        serializer = self.get_serializer(result, many=True)
        return Response(serializer.data)


class PaymentCreateView(generics.CreateAPIView):
    """
    POST /api/fees/payments/
    Records a payment and returns the updated fee row.
    """

    serializer_class = PaymentCreateSerializer
    permission_classes = [IsBursar | IsAdmin]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = serializer.save(received_by=request.user)
        balance = FeeBalance.objects.get(
            student=payment.student,
            fee_structure=payment.fee_structure,
        )
        record = build_fee_record(payment.student, payment.fee_structure, balance)
        output = FeeRecordSerializer(record)
        return Response(output.data, status=status.HTTP_201_CREATED)


class FeeSummaryView(generics.RetrieveAPIView):
    """
    GET /api/fees/summary/
    Returns financial aggregation for the current term.
    """

    serializer_class = FeeSummarySerializer
    permission_classes = [IsBursar | IsAdmin | IsHeadTeacher]

    def get(self, request):
        current_term = Term.objects.filter(is_current=True).first()
        if not current_term:
            return Response({"detail": "No current term set."}, status=400)

        totals = term_fee_totals(current_term)
        active_bursaries = Bursary.objects.filter(
            term=current_term,
            is_active=True,
        ).count()

        serializer = self.get_serializer(
            {
                "totalExpected": float(totals["expected"]),
                "totalCollected": float(totals["collected"]),
                "totalOutstanding": float(totals["outstanding"]),
                "activeBursaries": active_bursaries,
                "studentsFullyPaid": totals["fully_paid"],
                "studentsPending": totals["pending"],
            }
        )
        return Response(serializer.data)


class BursaryViewSet(viewsets.ModelViewSet):
    serializer_class = BursarySerializer
    permission_classes = [IsBursar | IsAdmin]
    filterset_fields = ["term", "is_active"]

    def get_queryset(self):
        return Bursary.objects.select_related("student", "term").all()


class PaymentListView(generics.ListAPIView):
    """
    GET /api/fees/payments/history/?studentNumber=...&termId=...
    """

    serializer_class = PaymentSerializer
    permission_classes = [IsBursar | IsAdmin | IsHeadTeacher]

    def get_queryset(self):
        qs = Payment.objects.select_related("student", "received_by").all()
        student_number = self.request.query_params.get("studentNumber")
        term_id = self.request.query_params.get("termId")
        if student_number:
            qs = qs.filter(student__student_number=student_number)
        if term_id:
            qs = qs.filter(fee_structure__term_id=term_id)
        return qs


class FeeStructureViewSet(viewsets.ModelViewSet):
    serializer_class = FeeStructureSerializer
    filterset_fields = ["term", "stream"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [(IsBursar | IsAdmin | IsHeadTeacher)()]
        return [(IsBursar | IsAdmin)()]

    def get_queryset(self):
        return FeeStructure.objects.select_related("stream__class_level", "term").all()


class ExpenseViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer
    permission_classes = [IsBursar | IsAdmin]
    filterset_fields = ["category"]

    def get_queryset(self):
        return Expense.objects.select_related("recorded_by").all()

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)