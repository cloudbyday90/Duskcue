// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'package:duskcue_mobile/playback/commands/wire.dart';
import 'package:duskcue_mobile/playback/coordinator.dart';
import 'package:flutter/foundation.dart';
import 'package:video_player/video_player.dart';

enum JourneyStep {
  open,
  frame,
  pause,
  checkpoint,
  seek,
  tracks,
  configure,
  background,
  resume,
  close,
  storage,
  recovery,
  reconcile,
}

enum PlayerStep {
  attach,
  initialize,
  seek,
  play,
  dispose,
  control,
  frameSample,
}

class PlaybackObservation {
  PlaybackObservation(this.scenario, {void Function(String)? emit})
    : _emit = emit ?? debugPrintSynchronously {
    if (!const {
      'baseline',
      'cold-retain',
      'cold-restore',
      'corrupt-retain',
      'corrupt-restore',
      'corrupt-refuse',
      'lost-outcomes',
      'worker-recovery',
      'relay-boundary',
      'relay-formats',
    }.contains(scenario)) {
      throw ArgumentError('Unknown playback scenario');
    }
  }

  final String scenario;
  final void Function(String) _emit;
  JourneyStep step = JourneyStep.open;
  int generation = 0, maximumAttachmentMs = 0, _count = 0;
  bool _commandFailed = false, _playerFailed = false;
  Stopwatch? _attachment;
  JourneyStep? _attachingStep;

  void _record(
    JourneyStep at,
    String operation,
    String outcome,
    int ordinal,
    int ms, {
    int status = 0,
  }) {
    if (_count >= 48 || ordinal < 0 || ordinal > 64) return;
    if (_count >= 44 && (outcome == 'begin' || outcome == 'ok')) return;
    _count++;
    _emit(
      'ANDROID_OBS $scenario $_count ${at.name} $operation $outcome '
      '$ordinal ${ms.clamp(0, 240000)} $status',
    );
  }

  void refusal(JourneyStep at, RequestStep operation, Object problem, int ms) {
    if (_commandFailed) return;
    _commandFailed = true;
    final status = problem is VodFailure ? problem.status : null;
    final valid =
        status != null &&
        status >= 100 &&
        status <= 599 &&
        (status < 200 || status >= 300);
    _record(
      at,
      operation.name,
      valid ? 'http' : 'uncertain',
      generation,
      ms,
      status: valid ? status : 0,
    );
  }

  void observe(PlaybackCoordinator owner) {
    final failure = owner.commands.error;
    if (failure != null && !_playerFailed) {
      _playerFailed = true;
      final status = failure.status;
      if (status != null && !_commandFailed) {
        refusal(step, RequestStep.command, failure, 0);
      }
      _record(
        step,
        PlayerStep.control.name,
        'failed',
        generation,
        _attachment?.elapsedMilliseconds ?? 0,
      );
    }
    if (owner.attaching && _attachment == null) {
      _attachingStep = step;
      _attachment = Stopwatch()..start();
      _record(step, PlayerStep.attach.name, 'begin', generation + 1, 0);
    } else if (!owner.attaching && _attachment != null) {
      final duration = (_attachment!..stop()).elapsedMilliseconds;
      _attachment = null;
      if (duration > maximumAttachmentMs) {
        maximumAttachmentMs = duration;
      }
      final initialized = owner.native.controller?.value.isInitialized == true;
      _record(
        _attachingStep!,
        PlayerStep.attach.name,
        owner.native.quarantined
            ? 'quarantined'
            : initialized && failure == null
            ? 'ok'
            : 'detached',
        generation,
        duration,
      );
    }
  }

  void frame(int ms) =>
      _record(step, PlayerStep.frameSample.name, 'ok', generation, ms);

  Future<void> measure(
    PlayerStep operation,
    int ordinal,
    Future<void> Function() action,
  ) async {
    final at = step;
    final timer = Stopwatch()..start();
    _record(at, operation.name, 'begin', ordinal, 0);
    try {
      await action();
      _record(at, operation.name, 'ok', ordinal, timer.elapsedMilliseconds);
    } catch (_) {
      _record(at, operation.name, 'failed', ordinal, timer.elapsedMilliseconds);
      rethrow;
    }
  }

  VideoPlayerController player(Uri uri) =>
      _ObservedPlayer(uri, this, ++generation);
}

enum RequestStep {
  context,
  files,
  prepare,
  start,
  status,
  operation,
  configuration,
  renewal,
  progress,
  withdraw,
  command,
}

class _ObservedPlayer extends VideoPlayerController {
  _ObservedPlayer(super.uri, this.observation, this.ordinal)
    : super.networkUrl(
        formatHint: VideoFormat.hls,
        videoPlayerOptions: VideoPlayerOptions(allowBackgroundPlayback: true),
      );

  final PlaybackObservation observation;
  final int ordinal;

  @override
  Future<void> initialize() =>
      observation.measure(PlayerStep.initialize, ordinal, super.initialize);
  @override
  Future<void> seekTo(Duration position) => observation.measure(
    PlayerStep.seek,
    ordinal,
    () => super.seekTo(position),
  );
  @override
  Future<void> play() =>
      observation.measure(PlayerStep.play, ordinal, super.play);
  @override
  Future<void> dispose() =>
      observation.measure(PlayerStep.dispose, ordinal, super.dispose);
}
