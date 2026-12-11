from django.db import models


class Workspace(models.Model):
    token = models.UUIDField(primary_key=True, editable=False)
    revision = models.PositiveIntegerField(default=0)
    configuration = models.JSONField(default=dict)
    updated = models.DateTimeField(auto_now=True)


class Entry(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    collection = models.CharField(max_length=20)
    key = models.CharField(max_length=90)
    position = models.PositiveIntegerField()
    value = models.JSONField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["workspace", "collection", "key"],
                name="unique_workspace_record",
            )
        ]
        indexes = [models.Index(fields=["workspace", "collection", "position"])]


class CommandReceipt(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    key = models.UUIDField()
    fingerprint = models.CharField(max_length=64)
    result = models.CharField(max_length=100, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["workspace", "key"], name="unique_command_receipt"
            )
        ]
