from django.urls import path
from board import views

urlpatterns = [
    path("", views.asset),
    path("api/state", views.state),
    path("api/command", views.command),
    path("<str:name>", views.asset),
]
