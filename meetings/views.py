from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework import status
from rest_framework.views import APIView

from datetime import datetime, timedelta

from django.shortcuts import get_object_or_404
from django.utils import timezone

from .models import Poll
from .serializers import PollSerializer, PollDetailSerializer
from .models import PollParticipant, AvailabilityBlock
from .serializers import AcceptInvitationSerializer, PollAvailabilitySerializer, SubmitAvailabilitySerializer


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
class PollAvailabilityView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, poll_id):
        # 1. Lấy poll (chỉ cho phép poll đang OPEN)
        poll = get_object_or_404(Poll, pk=poll_id, status=Poll.STATUS_OPEN)

        # 2. Lấy participant tương ứng user hiện tại
        try:
            participant = PollParticipant.objects.get(poll=poll, user=request.user)
        except PollParticipant.DoesNotExist:
            return Response(
                {"detail": "You are not a participant of this poll."},
                status=403,
            )

        # 3. Lấy toàn bộ participants & availability của poll
        participants = PollParticipant.objects.filter(poll=poll).select_related("user")

        availability_qs = (
            AvailabilityBlock.objects.filter(poll=poll)
            .select_related("user")
        )

        # map: user_id -> set(start_time)
        user_slots_map = {}
        for block in availability_qs:
            user_slots_map.setdefault(block.user_id, set()).add(block.start_time)

        # 4. Generate time slots từ config poll
        slots = []
        duration = timedelta(minutes=poll.duration_minutes)
        current_date = poll.date_start

        while current_date <= poll.date_end:
            start_dt = datetime.combine(current_date, poll.day_start_time)
            end_of_day = datetime.combine(current_date, poll.day_end_time)

            # Nếu USE_TZ = True, đảm bảo datetime là aware
            if timezone.is_naive(start_dt):
                tz = timezone.get_default_timezone()
                start_dt = timezone.make_aware(start_dt, tz)
                end_of_day = timezone.make_aware(end_of_day, tz)

            current_start = start_dt

            while current_start + duration <= end_of_day:
                current_end = current_start + duration

                # group_available_count = số user đã chọn slot này
                group_available_count = 0
                for p in participants:
                    user_available_starts = user_slots_map.get(p.user_id, set())
                    if current_start in user_available_starts:
                        group_available_count += 1

                # your_available = user hiện tại có chọn slot này hay không
                your_available = current_start in user_slots_map.get(request.user.id, set())

                slots.append(
                    {
                        "start": current_start,
                        "end": current_end,
                        "your_available": your_available,
                        "group_available_count": group_available_count,
                    }
                )

                current_start = current_end

            current_date += timedelta(days=1)

        # 5. Serialize & trả về
        data = {
            "poll": poll,
            "participants": participants,
            "slots": slots,
        }
        serializer = PollAvailabilitySerializer(data)
        return Response(serializer.data)
class SubmitAvailabilityView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, poll_id):
        # 1. Validate body
        serializer = SubmitAvailabilitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        slots = serializer.validated_data["slots"]

        # 2. Lấy poll
        poll = get_object_or_404(Poll, pk=poll_id)

        # 3. Kiểm tra user có trong poll không
        try:
            participant = PollParticipant.objects.get(poll=poll, user=request.user)
        except PollParticipant.DoesNotExist:
            return Response(
                {"detail": "You are not a participant of this poll."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # 4. Xoá availability cũ của user trong poll này
        AvailabilityBlock.objects.filter(
            poll=poll,
            user=request.user
        ).delete()

        # 5. Validate & tạo block mới
        duration = timedelta(minutes=poll.duration_minutes)
        created_count = 0

        for slot in slots:
            try:
                start = slot.get("start")
                end = slot.get("end")

                start_dt = datetime.fromisoformat(start)
                end_dt = datetime.fromisoformat(end)
            except Exception:
                return Response(
                    {"detail": f"Invalid datetime format: {slot}"},
                    status=400
                )

            # Validate nằm trong khung ngày poll
            if not (poll.date_start <= start_dt.date() <= poll.date_end):
                return Response(
                    {"detail": f"Slot {start} outside poll date range"},
                    status=400
                )

            # Validate nằm trong khung giờ poll
            if not (poll.day_start_time <= start_dt.time() < poll.day_end_time):
                return Response(
                    {"detail": f"Slot {start} outside daily time range"},
                    status=400
                )

            # Validate duration đúng
            if end_dt - start_dt != duration:
                return Response(
                    {"detail": f"Slot duration invalid: {slot}"},
                    status=400
                )

            # Tạo block
            AvailabilityBlock.objects.create(
                poll=poll,
                user=request.user,
                start_time=start_dt,
                end_time=end_dt,
            )
            created_count += 1

        # 6. Đánh dấu participant đã submit
        participant.has_responded = True
        participant.save(update_fields=["has_responded"])

        return Response(
            {
                "message": "Availability saved.",
                "saved_slots": created_count,
            },
            status=200
        )