from rest_framework.routers import DefaultRouter

from .views import ContinuousAssessmentViewSet, MarksViewSet

router = DefaultRouter()
router.register("marks", MarksViewSet, basename="marks")
router.register("assessments", ContinuousAssessmentViewSet, basename="assessments")

urlpatterns = router.urls