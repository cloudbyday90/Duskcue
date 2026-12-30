# Relay TLS fixture

All credentials here are public test fixtures. They protect no deployment or user data. Never install the test CA in platform trust or use the key outside qualification. Production connections retain normal SDK trust and hostname verification.

The Android fault gateway keeps its original `relay-localhost-cert.pem` and matching test key. That fixture expires in January 2036. The Flutter transport test uses the same public key in a separate non-CA leaf (`relay-server.pem`) with server authentication usage and only the DNS name `localhost`. Only its isolated test context trusts `relay-ca.pem`. A default client and a client requesting the loopback IP must both fail before HTTP dispatch.

Renew the pair before February 26, 2029 with `pwsh -File clients/mobile/test/fixtures/renew-relay-chain.ps1` from the repository root. The generator issues a 790-day leaf, writes only the two public certificates and discards its new signing key. Update this date and run `node scripts/testing-memory/run.mjs flutter-test test/playback_relay_transport_test.dart` before committing both certificates. Confirm both hosted mobile jobs, including macOS trust evaluation.
