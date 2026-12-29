"""
URL configuration for server project.
"""

from django.contrib import admin
from django.urls import include, path, re_path
from . import views

from rest_framework import permissions
from drf_yasg.views import get_schema_view
from drf_yasg import openapi

schema_view = get_schema_view(
    openapi.Info(
        title="DERBY API",
        default_version="v1",
        description="API documentation for DERBY",
    ),
    public=True,
    permission_classes=(permissions.AllowAny,),
)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("health/", views.health),
    path("accounts/api/", include("accounts.urls")),
    path("sports/api/", include("sports.urls")),
    path("swagger/", schema_view.with_ui("swagger", cache_timeout=0), name="schema-swagger-ui"),
    path("redoc/", schema_view.with_ui("redoc", cache_timeout=0), name="schema-redoc"),
    path("", views.frontend, name="frontend"),
    re_path(
        r"^(?!admin/|health/|accounts/api/|sports/api/|swagger/|redoc/|static/).*$",
        views.frontend,
        name="frontend-spa",
    ),
]
