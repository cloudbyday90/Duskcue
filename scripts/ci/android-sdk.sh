# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

set -euo pipefail

sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
if [[ "$sdk" != /* || ! -d "$sdk" ]]; then
    echo 'A valid absolute Android SDK root is required.' >&2
    exit 1
fi
if [[ -n "${ANDROID_SDK_ROOT:-}" && ! "$sdk" -ef "$ANDROID_SDK_ROOT" ]]; then
    echo 'ANDROID_HOME and ANDROID_SDK_ROOT disagree.' >&2
    exit 1
fi

manager="$sdk/cmdline-tools/latest/bin/sdkmanager"
if [[ ! -x "$manager" ]]; then
    echo 'The Android SDK command-line tools are missing.' >&2
    exit 1
fi

(
    set +o pipefail
    yes | "$manager" --sdk_root="$sdk" --licenses > /dev/null
)
"$manager" --sdk_root="$sdk" 'platforms;android-36' 'build-tools;36.0.0'
test -s "$sdk/platforms/android-36/android.jar"
test -x "$sdk/build-tools/36.0.0/aapt2"
