# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

set -euo pipefail

root=$(mktemp -d)
trap 'rm -r -- "$root"' EXIT
sdk="$root/android sdk"
manager="$sdk/cmdline-tools/latest/bin/sdkmanager"
mkdir -p "$(dirname "$manager")" "$sdk/platforms/android-36" "$sdk/build-tools/36.0.0"
printf 'fixture' > "$sdk/platforms/android-36/android.jar"
touch "$sdk/build-tools/36.0.0/aapt2"
chmod +x "$sdk/build-tools/36.0.0/aapt2"
cat > "$manager" <<'EOF'
#!/usr/bin/env bash
set -eu
[[ "$1" == "--sdk_root=$EXPECTED_ROOT" ]]
if [[ "$2" == --licenses ]]; then
    read -r reply
    [[ "$reply" == y ]]
    exit "${LICENSE_RESULT:-0}"
fi
[[ $# == 3 && "$2" == 'platforms;android-36' && "$3" == 'build-tools;36.0.0' ]]
printf 'installed\n' >> "$EXPECTED_ROOT/calls"
exit "${INSTALL_RESULT:-0}"
EOF
chmod +x "$manager"
export EXPECTED_ROOT="$sdk"
export ANDROID_HOME="$sdk"
export ANDROID_SDK_ROOT="$sdk"
bash scripts/ci/android-sdk.sh
ANDROID_HOME='' bash scripts/ci/android-sdk.sh
ANDROID_SDK_ROOT='' bash scripts/ci/android-sdk.sh
[[ $(wc -l < "$sdk/calls") == 3 ]]

reject() {
    if env "$@" bash scripts/ci/android-sdk.sh 2>/dev/null; then
        echo 'Unexpected SDK setup success' >&2
        exit 1
    fi
}
reject ANDROID_HOME= ANDROID_SDK_ROOT=
reject ANDROID_SDK_ROOT="$root"
reject LICENSE_RESULT=3
[[ $(wc -l < "$sdk/calls") == 3 ]]
reject INSTALL_RESULT=2
chmod -x "$sdk/build-tools/36.0.0/aapt2"
reject
chmod -x "$manager"
reject
[[ $(wc -l < "$sdk/calls") == 5 ]]
