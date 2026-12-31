# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

import os
from contextlib import ExitStack, contextmanager
from pathlib import Path
import secrets
import subprocess
import sys
import time

import dbus

from display import displays, unavailable

INSTANCE = "com.duskcue.desktop.SingleInstance"
SECRET = "org.freedesktop.secrets"
CONFIG = """<busconfig>
  <type>session</type>
  <listen>unix:path=/tmp/runtime/bus</listen>
  <auth>EXTERNAL</auth>
  <policy context="default">
    <allow own="*"/>
    <allow send_destination="*"/>
    <allow receive_sender="*"/>
  </policy>
</busconfig>"""


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def stop(child):
    if child.poll() is None:
        child.terminate()
        try:
            child.wait(timeout=4)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait(timeout=4)
            raise


@contextmanager
def start(args, **options):
    child = subprocess.Popen(args, **options)
    try:
        yield child
    finally:
        stop(child)


def wait(predicate, label, child):
    deadline = time.monotonic() + 18
    while not predicate():
        require(child.poll() is None, "Child exited during " + label)
        require(time.monotonic() < deadline, "Timeout during " + label)
        time.sleep(0.05)


def check(phase):
    return start(["/opt/check", "--ignored", "--exact", "desktop_bus_tests::private_session",
                  "--nocapture"], env=dict(os.environ, DUSKCUE_FIXTURE_PHASE=phase))


def completed(child, phase):
    require(child.wait(timeout=12) == 0, "Desktop fixture failed")
    require(Path("/tmp", phase + ".complete").is_file(), "Missing Rust test completion")


def unlock(stack, bus, password):
    store = stack.enter_context(start(
        ["gnome-keyring-daemon", "--foreground", "--unlock", "--components=secrets"],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL))
    with store.stdin:
        store.stdin.write(password)
    wait(lambda: bus.name_has_owner(SECRET), "Secret Service", store)
    return store


def session():
    os.umask(0o077)
    for directory in ["/tmp/home", "/tmp/runtime"]:
        Path(directory).mkdir(mode=0o700)
    os.environ["DBUS_SESSION_BUS_ADDRESS"] = "unix:path=/tmp/runtime/bus"
    Path("/tmp/session.conf").write_text(CONFIG)
    with check("executor") as executor:
        completed(executor, "executor")
    print("PASS executor-teardown")
    unavailable()
    with check("cold") as cold:
        completed(cold, "cold")
    print("PASS cold-loss")
    with ExitStack() as stack:
        own = stack.enter_context
        daemon = own(start(["dbus-daemon", "--nofork", "--config-file=/tmp/session.conf"]))
        wait(Path("/tmp/runtime/bus").exists, "private bus", daemon)
        bus = dbus.SessionBus(private=True)
        stack.callback(bus.close)
        displays(bus, start, wait, completed)
        password = secrets.token_hex(32).encode()
        store = unlock(stack, bus, password)
        receiver = own(start([sys.executable, "-B", "/opt/notifications.py"]))
        wait(lambda: bus.name_has_owner("org.freedesktop.Notifications"), "receiver", receiver)
        primary = own(check("primary"))
        wait(Path("/tmp/stored").exists, "keyring write", primary)
        with check("reader") as reader:
            completed(reader, "reader")
        Path("/tmp/verified").touch()
        wait(Path("/tmp/ready").exists, "notification delivery", primary)
        print("PASS keyring")
        print("PASS notifications")
        owner = bus.get_name_owner(INSTANCE)
        for url in ["https://unrelated.invalid", "duskcue://unknown", "duskcue://live-tv"]:
            subprocess.run(["/opt/secondary", url], check=True, timeout=6)
            require(bus.get_name_owner(INSTANCE) == owner, "Primary instance changed")
        Path("/tmp/forwarded").touch()
        wait(Path("/tmp/observed").exists, "navigation", primary)
        print("PASS single-instance")
        stop(store)
        wait(lambda: not bus.name_has_owner(SECRET), "keyring shutdown", primary)
        Path("/tmp/service-lost").touch()
        completed(primary, "primary")
        print("PASS service-loss")
        stop(receiver)
        require(not Path("/tmp/invalid-notification").exists(), "Unexpected notification payload")
        active = unlock(stack, bus, password)
        connected = own(check("connected"))
        wait(Path("/tmp/connected").exists, "connected keyring", connected)
        require(active.poll() is None and bus.name_has_owner(SECRET), "Keyring lost before disconnect")
        stop(daemon)
        Path("/tmp/bus-lost").touch()
        completed(connected, "connected")
    print("PASS bus-loss")


session()
