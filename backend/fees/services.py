from datetime import date
from decimal import Decimal

from django.db.models import Sum

from students.models import Student

from .models import Expense, FeeStructure, Payment


def term_fee_totals(term):
    """
    Fee position for every active student whose stream has a fee structure in `term`.

    expected  = structure amount x active students in that stream
    collected = payments recorded against the term's structures
    """
    zero = Decimal("0")
    if term is None:
        return {
            "expected": zero,
            "collected": zero,
            "outstanding": zero,
            "fully_paid": 0,
            "pending": 0,
        }

    structures = {
        fs.stream_id: fs.amount_expected for fs in FeeStructure.objects.filter(term=term)
    }
    students = Student.objects.filter(status="Active", stream_id__in=structures.keys())
    paid_by_student = {
        row["student"]: row["total"]
        for row in Payment.objects.filter(fee_structure__term=term)
        .values("student")
        .annotate(total=Sum("amount"))
    }

    expected = collected = zero
    fully_paid = pending = 0
    for student in students.only("id", "stream_id"):
        due = structures[student.stream_id]
        paid = paid_by_student.get(student.id, zero)
        expected += due
        collected += min(paid, due)
        if paid >= due:
            fully_paid += 1
        else:
            pending += 1

    return {
        "expected": expected,
        "collected": collected,
        "outstanding": max(zero, expected - collected),
        "fully_paid": fully_paid,
        "pending": pending,
    }


def expenses_this_month(today=None):
    today = today or date.today()
    return (
        Expense.objects.filter(date__year=today.year, date__month=today.month).aggregate(
            total=Sum("amount")
        )["total"]
        or Decimal("0")
    )