from django.contrib.auth import get_user_model
from django.utils.crypto import get_random_string
from rest_framework import serializers
from django.utils import timezone

from datetime import datetime

from .models import Poll, PollParticipant

User = get_user_model()


class PollSerializer(serializers.ModelSerializer):
    """
    Dùng chung cho:
    - GET /api/polls/  (list)
    - POST /api/polls/ (create)
    """

    # danh sách user_id được mời, chỉ dùng khi create
    participant_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
        help_text="Danh sách user_id được mời vào poll"
    )

    # các field chỉ đọc để show ở màn list
    schedule_window_text = serializers.SerializerMethodField(read_only=True)
    responses_text = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Poll
        fields = [
            'id',
            'title',
            'description',
            'timezone',
            'date_start',
            'date_end',
            'duration_minutes',
            'day_start_time',
            'day_end_time',
            'min_required',
            'status',

            # write-only khi create
            'participant_ids',

            # read-only cho màn list
            'schedule_window_text',
            'responses_text',
        ]
        read_only_fields = ['status']

    # ---------- CREATE ----------

    def create(self, validated_data):
        request = self.context['request']
        host = request.user

        participant_ids = validated_data.pop('participant_ids', [])

        # tạo code random cho link chia sẻ
        code = get_random_string(10)

        poll = Poll.objects.create(
            host=host,
            code=code,
            **validated_data
        )

        # thêm host vào participant, role = HOST
        PollParticipant.objects.create(
            poll=poll,
            user=host,
            role=PollParticipant.ROLE_HOST,
            status=PollParticipant.STATUS_ACCEPTED,
            has_responded=False,
        )

        # thêm các member (nếu có)
        unique_ids = set(participant_ids)
        unique_ids.discard(host.id)  # tránh add host 2 lần

        for user_id in unique_ids:
            try:
                user = User.objects.get(id=user_id)
            except User.DoesNotExist:
                continue  # bỏ qua id không tồn tại

            PollParticipant.objects.create(
                poll=poll,
                user=user,
                role=PollParticipant.ROLE_MEMBER,
                status=PollParticipant.STATUS_INVITED,
                has_responded=False,
            )

        return poll

    # ---------- FIELDS ĐỌC THÊM ----------

    def get_schedule_window_text(self, obj: Poll):
        # ví dụ: "18 Nov – 22 Nov · 30 minutes"
        return f"{obj.date_start} – {obj.date_end} · {obj.duration_minutes} minutes"

    def get_responses_text(self, obj: Poll):
        total = obj.participants.count()
        responded = obj.participants.filter(has_responded=True).count()
        return f"{responded} / {total} submitted"
class PollDetailSerializer(serializers.ModelSerializer):
    participants = serializers.SerializerMethodField()
    shareable_link = serializers.SerializerMethodField()

    class Meta:
        model = Poll
        fields = [
            'id',
            'title',
            'description',
            'timezone',
            'date_start',
            'date_end',
            'duration_minutes',
            'day_start_time',
            'day_end_time',
            'min_required',
            'status',

            'participants',
            'shareable_link',
        ]

    def get_participants(self, obj):
        data = []
        for p in obj.participants.select_related('user'):
            data.append({
                "user_id": p.user.id,
                "name": p.user.username,
                "role": p.role,
                "status": p.status,
                "has_responded": p.has_responded,
            })
        return data

    def get_shareable_link(self, obj):
        request = self.context.get('request')
        base = request.build_absolute_uri('/')[:-1]
        return f"{base}/poll/{obj.code}"
class AcceptInvitationSerializer(serializers.Serializer):
    """
    Serializer rất đơn giản: chỉ để validate và update trạng thái.
    """
    def save(self, **kwargs):
        participant: PollParticipant = self.context['participant']

        participant.status = PollParticipant.STATUS_ACCEPTED
        participant.responded_at = timezone.now()
        participant.save()

        return participant

class AvailabilitySlotSerializer(serializers.Serializer):
    start = serializers.DateTimeField()
    end = serializers.DateTimeField()
    your_available = serializers.BooleanField()
    group_available_count = serializers.IntegerField()


class PollAvailabilitySerializer(serializers.Serializer):
    poll = serializers.SerializerMethodField()
    participants = serializers.SerializerMethodField()
    slots = AvailabilitySlotSerializer(many=True)
    summary = serializers.SerializerMethodField()

    def get_poll(self, obj):
        poll = obj["poll"]
        return {
            "id": poll.id,
            "title": poll.title,
            "date_start": poll.date_start,
            "date_end": poll.date_end,
            "day_start_time": poll.day_start_time,
            "day_end_time": poll.day_end_time,
            "duration_minutes": poll.duration_minutes,
            "min_required": poll.min_required,
        }

    def get_participants(self, obj):
        participants = obj["participants"]
        return [
            {
                "id": p.id,
                "user_id": p.user_id,
                "full_name": p.user.get_full_name() or p.user.username,
                "status": p.status,
                "has_responded": p.has_responded,
            }
            for p in participants
        ]

    def get_summary(self, obj):
        participants = obj["participants"]
        total = participants.count()
        submitted = sum(1 for p in participants if p.has_responded)
        return {
            "responses_text": f"{submitted} / {total} submitted",
            "submitted_count": submitted,
            "total_participants": total,
        }
class SubmitAvailabilitySerializer(serializers.Serializer):
    slots = serializers.ListField(
        child=serializers.DictField(), allow_empty=True
    )