from django.db import models
from django.conf import settings


class Poll(models.Model):
    """
    Một poll group meeting (ví dụ: 'Weekly check-in với team').
    """
    STATUS_OPEN = 'OPEN'
    STATUS_CLOSED = 'CLOSED'
    STATUS_CHOICES = [
        (STATUS_OPEN, 'Open'),
        (STATUS_CLOSED, 'Closed'),
    ]

    host = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='hosted_polls'
    )

    code = models.CharField(
        max_length=32,
        unique=True,
        help_text="Mã dùng cho link share, ví dụ: abcd1234"
    )

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    timezone = models.CharField(max_length=64, default='Asia/Ho_Chi_Minh')

    date_start = models.DateField()
    date_end = models.DateField()

    duration_minutes = models.PositiveIntegerField(default=30)

    day_start_time = models.TimeField()   # ví dụ 09:00
    day_end_time = models.TimeField()     # ví dụ 17:00

    min_required = models.PositiveIntegerField(null=True, blank=True)

    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default=STATUS_OPEN,
    )

    final_start_time = models.DateTimeField(null=True, blank=True)
    final_end_time = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} (#{self.id})"


class PollParticipant(models.Model):
    """
    User tham gia 1 poll (kể cả host nếu chọn include).
    """
    ROLE_HOST = 'HOST'
    ROLE_MEMBER = 'MEMBER'
    ROLE_CHOICES = [
        (ROLE_HOST, 'Host'),
        (ROLE_MEMBER, 'Member'),
    ]

    STATUS_INVITED = 'INVITED'
    STATUS_ACCEPTED = 'ACCEPTED'
    STATUS_CHOICES = [
        (STATUS_INVITED, 'Invited'),
        (STATUS_ACCEPTED, 'Accepted'),
        # Nếu sau này muốn thêm DECLINED thì bổ sung ở đây
    ]

    poll = models.ForeignKey(
        Poll,
        on_delete=models.CASCADE,
        related_name='participants'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='poll_participations'
    )

    role = models.CharField(
        max_length=10,
        choices=ROLE_CHOICES,
        default=ROLE_MEMBER,
    )

    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default=STATUS_INVITED,
    )

    has_responded = models.BooleanField(default=False)

    invited_at = models.DateTimeField(auto_now_add=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ('poll', 'user')

    def __str__(self):
        return f"{self.user} in {self.poll} ({self.role})"


class AvailabilityBlock(models.Model):
    """
    Một block thời gian mà user chọn là rảnh trong poll đó.
    Ví dụ: 2025-11-20 09:00–09:30.
    """
    poll = models.ForeignKey(
        Poll,
        on_delete=models.CASCADE,
        related_name='availability_blocks'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='availability_blocks'
    )

    start_time = models.DateTimeField()
    end_time = models.DateTimeField()

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('poll', 'user', 'start_time', 'end_time')
        indexes = [
            models.Index(fields=['poll', 'start_time', 'end_time']),
        ]

    def __str__(self):
        return f"{self.user} free {self.start_time} - {self.end_time} (poll {self.poll_id})"
