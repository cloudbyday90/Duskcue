// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'package:duskcue_mobile/playback/commands/wire.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'ambient_support.dart';

Future<Map<String, Object?>> ambientStopLoss(
  WidgetTester tester,
  MethodChannel channel,
  AmbientHarness f,
) async {
  Future<void> tap(String label) async {
    final control = find.text(label);
    await tester.ensureVisible(control);
    await tester.tap(control);
    await tester.pump();
  }

  Future<Map<String, Object?>?> journal() => channel
      .invokeMapMethod<String, Object?>('ambientJournalStop')
      .timeout(const Duration(seconds: 5));
  Future<bool?> released() => channel
      .invokeMethod<bool>('ambientHostReleased')
      .timeout(const Duration(seconds: 5));
  final pending = isA<PlatformException>().having(
    (e) => e.code,
    'code',
    'ambient_cleanup_pending',
  );
  await f.open();
  final start = entity(f.status.requestId, v7: true);
  final output = entity(f.status.outputRevision, v7: true);
  expect(await released(), isFalse);
  await tap('Stop channel');
  Future<void> retained(String error) async {
    await f.until(
      (s) =>
          s.state == 'cleanup' &&
          s.error == error &&
          s.withdrawalPending &&
          s.cleanupPending &&
          !s.busy,
    );
    expect(f.status.requestId, start);
    expect(f.status.outputRevision, output);
    expect(f.status.isPlaying, isFalse);
    expect(await journal(), {
      'start': start,
      'output': output,
      'phase': 'cleanup',
    });
    await f.until(
      (_) => find
          .text('Channel cleanup is not yet confirmed')
          .evaluate()
          .isNotEmpty,
      seconds: 5,
    );
    expect(find.byType(AndroidView), findsNothing);
    expect(find.byType(Slider), findsNothing);
    for (final label in ['Play', 'Pause', 'Stop channel']) {
      final button = find.ancestor(
        of: find.text(label),
        matching: find.byWidgetPredicate(
          (widget) => widget is ButtonStyleButton,
        ),
      );
      expect(tester.widget<ButtonStyleButton>(button).onPressed, isNull);
    }
  }

  await retained('cleanup_uncertain');
  await expectLater(f.service.stop(), throwsA(pending));
  await expectLater(
    f.start(channel: entity(f.fixture['next_channel'])),
    throwsA(pending),
  );
  await f.witness('/qualification/ambient-stop-loss', 'check');
  await tap('Check status');
  await retained('server_refused');
  await f.witness('/qualification/ambient-stop-loss', 'check-again');
  await tap('Check status');
  await f.until(
    (s) =>
        !s.isActive &&
        !s.cleanupPending &&
        !s.withdrawalPending &&
        find.text('Channel stopped').evaluate().isNotEmpty,
  );
  expect(await journal(), isNull);
  final deadline = DateTime.now().add(const Duration(seconds: 5));
  while (await released() != true) {
    if (DateTime.now().isAfter(deadline)) {
      fail('Ambient service still attached');
    }
    await tester.pump(const Duration(milliseconds: 100));
  }
  final receipt = await f.serverStatus(start, suffix: '/settlement');
  expect(receipt['request_id'], start);
  expect(receipt['status'], 'settled');
  expect(receipt['parent_released'], isTrue);
  return {
    'start': start,
    'output': output,
    'lost_stop_retained': true,
    'replacement_refused': true,
    'read_only_settlement': true,
    'host_released': true,
  };
}
