from pathlib import Path

from django.conf import settings
from django.http import Http404
from django.shortcuts import render
from rest_framework.response import Response
from rest_framework.decorators import api_view
from rest_framework import status


@api_view(["GET"])
def health(request):
    return Response({"status": "ok"}, status=status.HTTP_200_OK)


def frontend(request):
    index_file = Path(settings.BASE_DIR) / "frontend_dist" / "index.html"
    if not index_file.is_file():
        raise Http404("Frontend build is not installed yet.")
    return render(request, "index.html")
