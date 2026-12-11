import json
from pathlib import Path
from uuid import UUID
from django.conf import settings
from django.db import transaction
from django.http import JsonResponse, FileResponse, Http404
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST
from .domain import ROLES, apply, visible, digest, RuleError
from .models import Workspace, CommandReceipt
from .store import fresh, load, save


@ensure_csrf_cookie
@require_GET
def asset(request, name="index.html"):
    if name not in {
        "index.html",
        "app.js",
        "theme.css",
        "extra.css",
        "icons.js",
        "reporting.js",
        "transport.js",
    }:
        raise Http404
    mime = (
        "text/html"
        if name.endswith("html")
        else "text/css" if name.endswith("css") else "text/javascript"
    )
    return FileResponse(
        (settings.BASE_DIR / "web" / name).open("rb"),
        content_type=mime + "; charset=utf-8",
    )


def current(req):
    item = (
        Workspace.objects.filter(token=req.session.get("workspace")).first()
        if req.session.get("workspace")
        else None
    )
    if item is None:
        item = fresh()
        req.session["workspace"] = str(item.token)
    return item


def payload(w, s, role, result=""):
    return dict(state=visible(s, role), revision=w.revision, role=role, result=result)


@ensure_csrf_cookie
@require_GET
def state(req):
    w = current(req)
    role = req.session.get("role", "manager")
    return JsonResponse(payload(w, load(w), role))


@require_POST
def command(req):
    try:
        p = json.loads(req.body)
        key = UUID(p["key"])
        role = req.session.get("role", "manager")
        action = p["action"]
        d = p.get("data", {})
        if action == "role":
            role = d["role"]
            if role not in ROLES:
                raise RuleError("Unknown presenter role.")
            req.session["role"] = role
            w = current(req)
            return JsonResponse(payload(w, load(w), role))
        if action == "reset":
            w = fresh()
            req.session.update({"workspace": str(w.token), "role": "manager"})
            return JsonResponse(payload(w, load(w), "manager"))
        with transaction.atomic():
            w = Workspace.objects.select_for_update().get(pk=current(req).pk)
            s = load(w)
            fingerprint = digest([role, action, d])
            dup = CommandReceipt.objects.filter(workspace=w, key=key).first()
            if dup:
                if dup.fingerprint != fingerprint:
                    raise RuleError("Request identifier already used.")
                return JsonResponse(payload(w, s, role, dup.result))
            if p["revision"] != w.revision:
                return JsonResponse(
                    {"error": "Workspace changed. Reopen the record and retry."},
                    status=409,
                )
            result = apply(s, role, action, d)
            save(w, s)
            CommandReceipt.objects.create(
                workspace=w, key=key, fingerprint=fingerprint, result=result or ""
            )
        return JsonResponse(payload(w, s, role, result))
    except (ValueError, TypeError, KeyError) as ex:
        return JsonResponse({"error": str(ex)}, status=400)
