from rest_framework.routers import DefaultRouter

from .views import PortfolioItemViewSet

router = DefaultRouter()
router.register("portfolios", PortfolioItemViewSet, basename="portfolio")

urlpatterns = router.urls