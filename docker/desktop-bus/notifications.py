# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

from pathlib import Path

import dbus
import dbus.service
from dbus.mainloop.glib import DBusGMainLoop
from gi.repository import GLib

SERVICE = "org.freedesktop.Notifications"


class Receiver(dbus.service.Object):
    @dbus.service.method(SERVICE, in_signature="", out_signature="as")
    def GetCapabilities(self):
        return ["body"]

    @dbus.service.method(SERVICE, in_signature="", out_signature="ssss")
    def GetServerInformation(self):
        return ("Duskcue", "Fixture", "1", "1.2")

    @dbus.service.method(SERVICE, in_signature="susssasa{sv}i", out_signature="u")
    def Notify(self, app, replaces, icon, summary, body, actions, hints, timeout):
        expected = "Accepted" if Path("/tmp/Rejected").exists() else "Rejected"
        if (
            summary != expected or body != "Desktop bus check"
            or app != "check" or icon != "check" or actions or hints
            or replaces != 0 or timeout != -1 or Path("/tmp/Accepted").exists()
        ):
            Path("/tmp/invalid-notification").touch()
            raise dbus.exceptions.DBusException("Unexpected notification")
        Path("/tmp", str(summary)).touch(exist_ok=False)
        if summary == "Rejected":
            raise dbus.exceptions.DBusException("Controlled refusal")
        return 1


DBusGMainLoop(set_as_default=True)
name = dbus.service.BusName(SERVICE, bus=dbus.SessionBus(), do_not_queue=True)
receiver = Receiver(name, "/org/freedesktop/Notifications")
GLib.MainLoop().run()
