from django.urls import path

from .views import ReportCardPDFView, StudentReportCardView

urlpatterns = [
    path("reports/student/<uuid:pk>/", StudentReportCardView.as_view(), name="report-card"),
    path("reports/student/<uuid:pk>/pdf/", ReportCardPDFView.as_view(), name="report-card-pdf"),
]