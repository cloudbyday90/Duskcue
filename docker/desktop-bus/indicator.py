# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

import json
import os
from pathlib import Path

import dbus
import dbus.service
from dbus.mainloop.glib import DBusGMainLoop
from gi.repository import GLib

SERVICE = "org.kde.StatusNotifierWatcher"


class Watcher(dbus.service.Object):
    @dbus.service.method(SERVICE, in_signature="s", out_signature="", sender_keyword="sender")
    def RegisterStatusNotifierItem(self, service, sender=None):
        address = str(service)
        destination, path = ((sender, address) if address.startswith("/")
                             else (address, "/StatusNotifierItem"))
        target = Path("/tmp", os.environ["GDK_BACKEND"] + ".indicator")
        pending = target.with_suffix(".pending")
        pending.write_text(json.dumps([sender, destination, path]))
        pending.replace(target)


DBusGMainLoop(set_as_default=True)
name = dbus.service.BusName(SERVICE, bus=dbus.SessionBus(), do_not_queue=True)
watcher = Watcher(name, "/StatusNotifierWatcher")
GLib.MainLoop().run()
