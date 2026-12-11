from uuid import uuid4
from django.db import transaction
from .models import Workspace, Entry
from .domain import build_seed

COLLECTIONS = (
    "requests",
    "assignments",
    "matters",
    "indicators",
    "ratings",
    "packs",
    "audit",
    "messages",
    "periods",
    "projects",
)


def load(w):
    s = {"config": w.configuration, **{k: [] for k in COLLECTIONS}}
    for kind, value in w.entry_set.order_by("position").values_list(
        "collection", "value"
    ):
        s[kind].append(value)
    return s


def save(w, s):
    old = {(x.collection, x.key): x for x in w.entry_set.all()}
    creates = []
    updates = []
    for kind in COLLECTIONS:
        for pos, value in enumerate(s[kind]):
            key = value["id"]
            row = old.pop((kind, key), None)
            if row is None:
                creates.append(
                    Entry(
                        workspace=w, collection=kind, key=key, position=pos, value=value
                    )
                )
            elif row.position != pos or row.value != value:
                row.position = pos
                row.value = value
                updates.append(row)
    if old:
        Entry.objects.filter(pk__in=[x.pk for x in old.values()]).delete()
    Entry.objects.bulk_create(creates)
    Entry.objects.bulk_update(updates, ["position", "value"])
    w.configuration = s["config"]
    w.revision += 1
    w.save()


@transaction.atomic
def fresh():
    w = Workspace.objects.create(token=uuid4())
    save(w, build_seed())
    return w
