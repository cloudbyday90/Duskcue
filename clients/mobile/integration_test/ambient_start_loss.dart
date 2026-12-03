// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'package:dio/dio.dart';
import 'package:duskcue_mobile/playback/commands/wire.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'ambient_support.dart';

Future<String?> ambientJournalStart(MethodChannel channel) => channel
    .invokeMethod<String>('ambientJournalStart')
    .timeout(const Duration(seconds: 5));

Future<Map<String, Object?>> ambientStartLoss(
  WidgetTester tester,
  MethodChannel channel,
  AmbientHarness f,
) async {
  Future<void> reached(String phase) async {
    final reply = await f.dio.post<Object?>(
      '/qualification/ambient-start-loss',
      data: {'phase': phase},
      options: Options(
        followRedirects: false,
        sendTimeout: const Duration(seconds: 5),
        receiveTimeout: const Duration(seconds: 5),
      ),
    );
    expect(reply.statusCode, 200);
  }

  await f.start();
  await f.screen();
  await f.until(
    (s) => s.state == 'uncertain' && s.requiresPlay && !s.busy,
    seconds: 25,
  );
  final start = entity(f.status.requestId, v7: true);
  expect(f.status.protocol, 'duskcue-vod-command/2');
  expect(f.status.error, isNotNull);
  expect(await ambientJournalStart(channel), start);
  expect(f.status.outputRevision, isNull);
  expect(f.status.videoFrames, 0);
  expect(f.status.isPlaying, isFalse);
  await f.until(
    (_) => find.text('Playback needs attention').evaluate().isNotEmpty,
    seconds: 5,
  );
  expect(find.byType(AndroidView), findsNothing);
  final play = find.ancestor(
    of: find.text('Play'),
    matching: find.byWidgetPredicate((widget) => widget is OutlinedButton),
  );
  expect(tester.widget<OutlinedButton>(play).onPressed, isNull);
  final pause = find.ancestor(
    of: find.text('Pause'),
    matching: find.byWidgetPredicate((widget) => widget is OutlinedButton),
  );
  expect(tester.widget<OutlinedButton>(pause).onPressed, isNull);
  await expectLater(
    f.service.play(),
    throwsA(
      isA<PlatformException>().having(
        (error) => error.code,
        'code',
        'check_status_required',
      ),
    ),
  );
  await reached('check');
  final check = find.text('Check status');
  await tester.ensureVisible(check);
  await tester.tap(check);
  await f.until((s) => s.state == 'ready' && !s.busy && s.error == null);
  final output = entity(f.status.outputRevision, v7: true);
  expect(f.status.requestId, start);
  expect(await ambientJournalStart(channel), start);
  expect(f.status.requiresPlay, isTrue);
  expect(f.status.isPlaying, isFalse);
  expect(f.status.videoFrames, 0);
  await f.until(
    (_) => find.text('Ready. Select Play to continue.').evaluate().isNotEmpty,
    seconds: 5,
  );
  expect(find.byType(AndroidView), findsNothing);
  await tester.ensureVisible(play);
  await reached('play');
  await tester.tap(play);
  await f.until(
    (s) =>
        s.state == 'ready' &&
        s.isPlaying &&
        s.videoFrames > 2 &&
        s.positionMs >= 250 &&
        !s.requiresPlay &&
        !s.busy,
  );
  expect(f.status.requestId, start);
  expect(f.status.outputRevision, output);
  await f.until(
    (_) => find.byType(AndroidView).evaluate().isNotEmpty,
    seconds: 5,
  );
  return {
    'start': start,
    'output': output,
    'lost_start_retained': true,
    'checked_without_playback': true,
    'explicit_play_decoded': true,
  };
}
