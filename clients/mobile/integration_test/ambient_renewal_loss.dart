// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'package:duskcue_mobile/playback/commands/wire.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'ambient_support.dart';

Future<void> reportRenewalFailure(MethodChannel channel) async {
  try {
    final flags = await channel
        .invokeMapMethod<String, bool>('ambientLeaseDiagnostics')
        .timeout(const Duration(seconds: 5));
    debugPrint('Ambient renewal cleanup flags $flags');
  } catch (_) {
    debugPrint('Ambient renewal cleanup flags unavailable.');
  }
}

Future<Map<String, Object?>> ambientRenewalLoss(
  WidgetTester tester,
  MethodChannel channel,
  AmbientHarness f,
) async {
  Future<void> reached(String phase) =>
      f.witness('/qualification/ambient-renewal-loss', phase);
  Future<void> tap(String label) async {
    final control = find.text(label);
    await tester.ensureVisible(control);
    await tester.tap(control);
    await tester.pump();
  }

  await f.open();
  final start = entity(f.status.requestId, v7: true);
  final output = entity(f.status.outputRevision, v7: true);
  Future<void> detached() async {
    expect(f.status.requestId, start);
    expect(f.status.outputRevision, output);
    expect(f.status.requiresPlay, isTrue);
    expect(f.status.isPlaying, isFalse);
    expect(f.status.videoFrames, 0);
    expect(
      await channel
          .invokeMethod<bool>('ambientLeaseDetached')
          .timeout(const Duration(seconds: 5)),
      isTrue,
    );
    expect(
      await channel
          .invokeMapMethod<String, Object?>('ambientJournalStop')
          .timeout(const Duration(seconds: 5)),
      {'start': start, 'output': output, 'phase': 'active'},
    );
    expect(find.byType(AndroidView), findsNothing);
    expect(find.byType(Slider), findsNothing);
  }

  Future<void> loss() async {
    await f.until(
      (s) =>
          s.state == 'uncertain' &&
          s.error == 'lease_uncertain' &&
          !s.cleanupPending &&
          !s.busy &&
          find
              .text('Playback authorization is uncertain')
              .evaluate()
              .isNotEmpty,
    );
    await detached();
    await expectLater(f.service.play(), throwsA(isA<PlatformException>()));
  }

  await loss();
  await reached('check');
  await tap('Check status');
  await f.until(
    (s) => s.state == 'uncertain' && s.error == 'server_refused' && !s.busy,
  );
  await detached();
  await reached('retry');
  await tap('Check status');
  await f.until(
    (s) =>
        s.state == 'ready' &&
        s.error == null &&
        !s.busy &&
        find.text('Ready. Select Play to continue.').evaluate().isNotEmpty,
  );
  await detached();
  await tester.pump(const Duration(seconds: 16));
  await f.until((s) => s.state == 'ready' && !s.busy);
  await detached();
  await reached('play');
  await tap('Play');
  await f.until((s) => !s.busy && s.isPlaying && s.videoFrames > 2);
  final frames = f.status.videoFrames;
  await f.until((s) => s.isPlaying && s.videoFrames > frames);
  expect(f.status.requestId, start);
  expect(f.status.outputRevision, output);
  await loss();
  await tester.pump(const Duration(seconds: 63));
  await reached('expired');
  await tap('Check status');
  await f.until(
    (s) =>
        s.state == 'cleanup' &&
        s.error == 'lease_expired' &&
        !s.busy &&
        find.text('Playback authorization ended').evaluate().isNotEmpty,
  );
  await detached();
  await expectLater(f.service.play(), throwsA(isA<PlatformException>()));
  await reached('stop');
  await f.stop();
  expect(
    await channel
        .invokeMethod<Object?>('ambientJournalStop')
        .timeout(const Duration(seconds: 5)),
    isNull,
  );
  return {
    'start': start,
    'output': output,
    'lost_renewal_retained': true,
    'checked_without_renewal': true,
    'explicit_play_decoded': true,
    'expired_viewer_refused': true,
  };
}
