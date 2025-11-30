from django.urls import path

from .views import PollListCreateView, PollDetailView, AcceptInvitationView

urlpatterns = [
    path('polls/', PollListCreateView.as_view(), name='poll-list-create'),
    path('polls/<int:poll_id>/', PollDetailView.as_view(), name='poll-detail'),
    path('polls/<int:poll_id>/accept/', AcceptInvitationView.as_view(), name='poll-accept'),
]

