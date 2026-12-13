from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    BursaryViewSet,
    ExpenseViewSet,
    FeeListView,
    FeeStructureViewSet,
    FeeSummaryView,
    PaymentCreateView,
    PaymentListView,
)

router = DefaultRouter()
router.register("fees/bursaries", BursaryViewSet, basename="bursary")
router.register("fees/structures", FeeStructureViewSet, basename="fee-structure")
router.register("fees/expenses", ExpenseViewSet, basename="expense")

urlpatterns = [
    path("fees/", FeeListView.as_view(), name="fee-list"),
    path("fees/payments/", PaymentCreateView.as_view(), name="fee-payment-create"),
    path("fees/payments/history/", PaymentListView.as_view(), name="fee-payment-list"),
    path("fees/summary/", FeeSummaryView.as_view(), name="fee-summary"),
] + router.urls