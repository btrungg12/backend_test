from django.urls import path

from .views import PollListCreateView, PollDetailView, AcceptInvitationView, PollAvailabilityView, SubmitAvailabilityView

urlpatterns = [
    path('polls/', PollListCreateView.as_view(), name='poll-list-create'),
    path('polls/<int:poll_id>/', PollDetailView.as_view(), name='poll-detail'),
    path('polls/<int:poll_id>/accept/', AcceptInvitationView.as_view(), name='poll-accept'),
    path(
        "polls/<int:poll_id>/availability/",
        PollAvailabilityView.as_view(),
        name="poll-availability",
    ),
    path(
        "polls/<int:poll_id>/availability/",
        PollAvailabilityView.as_view(),
        name="poll-availability"
    ),
    path(
        "polls/<int:poll_id>/availability/submit/",
        SubmitAvailabilityView.as_view(),
        name="submit-availability"
    ),
    
]

