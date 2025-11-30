from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework import status
from rest_framework.views import APIView

from .models import Poll
from .serializers import PollSerializer, PollDetailSerializer
from .models import PollParticipant
from .serializers import AcceptInvitationSerializer


class PollListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/polls/   -> list các poll mà user đang tham gia (hoặc host)
    POST /api/polls/   -> tạo poll mới
    """
    serializer_class = PollSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return (
            Poll.objects
            .filter(participants__user=user)
            .distinct()
            .order_by('-created_at')
        )


class PollDetailView(generics.RetrieveAPIView):
    """
    GET /api/polls/<poll_id>/ -> xem chi tiết 1 poll
    """
    serializer_class = PollDetailSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_url_kwarg = 'poll_id'
    lookup_field = 'id'

    def get_queryset(self):
        user = self.request.user
        # Chỉ cho xem poll mà user là participant
        return Poll.objects.filter(participants__user=user).distinct()

class AcceptInvitationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, poll_id):
        user = request.user

        try:
            participant = PollParticipant.objects.get(
                poll_id=poll_id,
                user=user
            )
        except PollParticipant.DoesNotExist:
            return Response(
                {"detail": "You are not invited to this poll."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Nếu đã accept rồi → trả về luôn
        if participant.status == PollParticipant.STATUS_ACCEPTED:
            return Response({"message": "Already accepted."})

        serializer = AcceptInvitationSerializer(
            data={},
            context={"participant": participant}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {"message": "Invitation accepted successfully."},
            status=status.HTTP_200_OK
        )

