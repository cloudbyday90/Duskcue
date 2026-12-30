# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

import json
import os
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import subprocess
import sys
import threading

import dbus

WATCHER = "org.kde.StatusNotifierWatcher"
PAGE = b"""<!doctype html><html lang=en><title>Desktop check</title>
<script>
window.__TAURI_INTERNALS__.invoke('app_info').then(info => {
    if (info.name === 'Duskcue') document.title = 'Duskcue shell verified';
});
</script></html>"""


class Page(BaseHTTPRequestHandler):
    timeout = 3

    def do_GET(self):
        if self.path != "/":
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(PAGE)))
        self.end_headers()
        self.wfile.write(PAGE)


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def unavailable():
    env = os.environ.copy()
    for name in ["DISPLAY", "WAYLAND_DISPLAY", "WAYLAND_SOCKET", "GDK_BACKEND"]:
        env.pop(name, None)
    for options in [{}, {"DISPLAY": ":61000", "GDK_BACKEND": "x11"}]:
        result = subprocess.run(["/opt/secondary", "duskcue://private-marker"],
                                env=env | options, capture_output=True, timeout=6)
        require(result.returncode == 1 and not result.stdout and
                result.stderr.strip() == b"Duskcue could not open a graphical display.",
                "Unexpected display refusal")
    print("PASS display-unavailable")


def tray_menu(bus, registration, process):
    sender, destination, path = json.loads(registration.read_text())
    owner = destination if destination.startswith(":") else bus.get_name_owner(destination)
    require(owner == sender, "Unexpected tray owner")
    pid = bus.call_blocking("org.freedesktop.DBus", "/org/freedesktop/DBus",
                            "org.freedesktop.DBus", "GetConnectionUnixProcessID",
                            "s", (sender,), timeout=3)
    require(pid == process.pid, "Unexpected tray process")
    item = bus.get_object(sender, path, introspect=False)
    props = dbus.Interface(item, dbus.PROPERTIES_IFACE)
    menu_path = props.Get("org.kde.StatusNotifierItem", "Menu", signature="ss", timeout=3)
    menu = dbus.Interface(bus.get_object(sender, menu_path, introspect=False),
                          "com.canonical.dbusmenu")
    _, root = menu.GetLayout(0, 1, ["label", "enabled"], signature="iias", timeout=3)
    actions = {str(props["label"]).replace("_", ""): item_id
               for item_id, props, _ in root[2] if "label" in props and props.get("enabled", True)}
    require(set(actions) == {"Open Duskcue", "Server Status", "Notifications", "Play / Pause", "Quit"},
            "Unexpected tray menu")
    return lambda label: menu.Event(actions[label], "clicked", dbus.Int32(0), 0,
                                    signature="isvu", timeout=3)


def exercise(bus, backend, start, wait, completed):
    env = dict(os.environ, GDK_BACKEND=backend, XDG_SESSION_TYPE=backend,
               G_DEBUG="fatal-criticals")
    env.pop("WAYLAND_SOCKET", None)
    env.pop("WAYLAND_DISPLAY", None)
    registration = Path("/tmp", backend + ".indicator")
    with ExitStack() as stack:
        own = stack.enter_context
        if backend == "x11":
            authority = Path("/tmp/runtime/fixture.xauth")
            authority.write_bytes(Path(env["XAUTHORITY"]).read_bytes())
            env["XAUTHORITY"] = str(authority)
        else:
            socket = "wayland-fixture"
            compositor = own(start(["weston", "--backend=x11", "--renderer=pixman",
                                    "--socket=" + socket, "--idle-time=0", "--no-config"]))
            wait(Path(env["XDG_RUNTIME_DIR"], socket).is_socket, "Wayland socket", compositor)
            env.pop("DISPLAY", None)
            env.pop("XAUTHORITY", None)
            env["WAYLAND_DISPLAY"] = socket
        watcher = own(start([sys.executable, "-B", "/opt/indicator.py"], env=env))
        wait(lambda: bus.name_has_owner(WATCHER), "tray watcher", watcher)
        child = own(start(["/opt/check", "--ignored", "--exact", "desktop_display_tests::private_display",
                           "--nocapture"], env=env))
        wait(Path("/tmp", backend + ".page").exists, backend + " WebKit IPC", child)
        require(Path("/tmp", backend + ".layout").is_file(), backend + " GTK layout")
        wait(registration.exists, backend + " tray registration", child)
        activate = tray_menu(bus, registration, child)
        activate("Server Status")
        wait(Path("/tmp", backend + ".status").exists, backend + " tray action", child)
        activate("Quit")
        completed(child, backend)
    print("PASS " + backend + "-layout")
    print("PASS " + backend + "-shell")


def displays(bus, start, wait, completed):
    with HTTPServer(("127.0.0.1", 5173), Page) as server:
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            for backend in ("x11", "wayland"):
                exercise(bus, backend, start, wait, completed)
        finally:
            server.shutdown()
            thread.join()
