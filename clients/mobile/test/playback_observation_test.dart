// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'dart:async';

import 'package:duskcue_mobile/playback/commands/wire.dart';
import 'package:flutter_test/flutter_test.dart';
import '../integration_test/observed_transport.dart';
import '../integration_test/playback_observation.dart';

void main() {
  test(
    'command failure is fixed to the first refusal without response details',
    () {
      for (final status in [null, 0, 99, 204, 409, 503, 600]) {
        final lines = <String>[];
        final trace = PlaybackObservation('baseline', emit: lines.add);
        final operation = requestStep(
          '/api/v1/playback-commands/private/configuration',
        );
        trace.refusal(
          JourneyStep.seek,
          operation,
          VodFailure('private', status: status),
          25,
        );
        trace.refusal(
          JourneyStep.close,
          RequestStep.withdraw,
          StateError('secret'),
          10,
        );
        final expected = status == 409 || status == 503
            ? 'http 0 25 $status'
            : 'uncertain 0 25 0';
        expect(lines, ['ANDROID_OBS baseline 1 seek configuration $expected']);
      }
    },
  );

  test(
    'late native completion stays with the original step and generation',
    () async {
      final lines = <String>[];
      final trace = PlaybackObservation('cold-retain', emit: lines.add)
        ..step = JourneyStep.storage;
      final gate = Completer<void>();
      final old = trace.measure(PlayerStep.initialize, 1, () => gate.future);
      trace.step = JourneyStep.close;
      await expectLater(
        trace.measure(PlayerStep.dispose, 2, () async {
          throw StateError('private');
        }),
        throwsStateError,
      );
      gate.complete();
      await old;
      expect(lines.last, contains('storage initialize ok 1 '));
      expect(lines[2], contains('close dispose failed 2 '));
      expect(lines.join(), isNot(contains('private')));
    },
  );

  test('events are bounded and reserve space for failure', () async {
    expect(() => PlaybackObservation('private'), throwsArgumentError);
    final lines = <String>[];
    final trace = PlaybackObservation('baseline', emit: lines.add);
    for (var i = 0; i < 100; i++) {
      await trace.measure(PlayerStep.play, 1, () async {});
    }
    trace.refusal(
      JourneyStep.seek,
      RequestStep.command,
      StateError('secret'),
      1000000,
    );
    expect(lines, hasLength(45));
    expect(lines.last, endsWith('uncertain 0 240000 0'));
  });
}
