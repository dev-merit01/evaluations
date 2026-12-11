import time
from django.core.management.base import BaseCommand
from django.db import transaction
from board.models import Workspace
from board.store import load, save
from board.domain import reminders


class Command(BaseCommand):
    help = "Queue reminder previews on the fictional workspace calendar."

    def add_arguments(self, parser):
        parser.add_argument("--once", action="store_true")

    def handle(self, *args, **options):
        while True:
            for pk in Workspace.objects.values_list("pk", flat=True).iterator():
                with transaction.atomic():
                    w = Workspace.objects.select_for_update().get(pk=pk)
                    s = load(w)
                    before = len(s["messages"])
                    reminders(s)
                    if len(s["messages"]) != before:
                        save(w, s)
            if options["once"]:
                return
            time.sleep(60)
