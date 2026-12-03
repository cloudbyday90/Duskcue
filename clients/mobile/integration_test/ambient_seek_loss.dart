// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'dart:async';
import 'package:duskcue_mobile/playback/commands/wire.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'ambient_support.dart';

Future<Map<String, Object?>?> ambientJournalSeek(MethodChannel channel) =>
    channel
        .invokeMapMethod<String, Object?>('ambientJournalSeek')
        .timeout(const Duration(seconds: 5));

Future<Map<String, Object?>> ambientSeekLoss(
  WidgetTester tester,
  MethodChannel channel,
  AmbientHarness f,
) async {
  Future<void> reached(String phase) =>
      f.witness('/qualification/ambient-seek-loss', phase);
  Future<void> tap(String label) async {
    final control = find.text(label);
    await tester.ensureVisible(control);
    await tester.tap(control);
    await tester.pump();
  }

  await f.open();
  final start = entity(f.status.requestId, v7: true);
  final previous = entity(f.status.outputRevision, v7: true);
  await tap('Pause');
  await f.until((s) => !s.isPlaying && !s.busy);
  await f.until((_) => find.text('Paused').evaluate().isNotEmpty, seconds: 5);
  const target = 5000;
  await expectLater(
    f.service.seek(target),
    throwsA(
      anyOf(
        isA<TimeoutException>(),
        isA<PlatformException>().having(
          (error) => error.code,
          'code',
          'ambient_control_unavailable',
        ),
      ),
    ),
  );
  await f.until((s) => s.state == 'uncertain' && s.requiresPlay && !s.busy);
  final pending = (await ambientJournalSeek(channel))!;
  final operation = entity(pending['operation'], v7: true);
  expect(pending, {'start': start, 'operation': operation, 'output': previous});

  await f.until(
    (_) => find.text('Playback needs attention').evaluate().isNotEmpty,
    seconds: 5,
  );
  expect(find.byType(AndroidView), findsNothing);
  expect(f.status.isPlaying, isFalse);
  await reached('check');
  await tap('Check status');
  await f.until(
    (s) => s.state == 'uncertain' && s.error == 'server_refused' && !s.busy,
  );
  expect(await ambientJournalSeek(channel), pending);
  expect(f.status.outputRevision, previous);
  expect(f.status.isPlaying, isFalse);
  await f.until(
    (_) => find.text('Playback needs attention').evaluate().isNotEmpty,
    seconds: 5,
  );
  expect(find.byType(AndroidView), findsNothing);
  await reached('check-again');
  await tap('Check status');
  await f.until((s) => s.state == 'ready' && !s.busy && s.error == null);
  final output = entity(f.status.outputRevision, v7: true);
  expect(output, isNot(previous));
  expect(f.status.requestId, start);
  expect(await ambientJournalSeek(channel), {
    'start': start,
    'operation': null,
    'output': output,
  });
  expect(f.status.requiresPlay, isTrue);
  expect(f.status.isPlaying, isFalse);
  expect(f.status.videoFrames, 0);
  await f.until(
    (_) => find.text('Ready. Select Play to continue.').evaluate().isNotEmpty,
    seconds: 5,
  );
  expect(find.byType(AndroidView), findsNothing);
  await expectLater(
    f.service.seek(target),
    throwsA(
      isA<PlatformException>().having(
        (error) => error.code,
        'code',
        'seek_unavailable',
      ),
    ),
  );
  await reached('play');
  await tap('Play');
  await f.until(
    (s) =>
        s.state == 'ready' &&
        s.isPlaying &&
        s.videoFrames > 2 &&
        s.positionMs >= target &&
        !s.busy,
  );
  expect(f.status.requestId, start);
  expect(f.status.outputRevision, output);
  return {
    'start': start,
    'previous': previous,
    'operation': operation,
    'output': output,
    'lost_seek_retained': true,
    'failed_viewer_read_retained': true,
    'checked_without_playback': true,
    'explicit_play_decoded': true,
  };
}
