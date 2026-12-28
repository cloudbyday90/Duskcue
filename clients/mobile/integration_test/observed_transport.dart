// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'dart:async';

import 'package:duskcue_mobile/playback/commands/retained.dart';
import 'package:duskcue_mobile/playback/commands/scope.dart';
import 'package:duskcue_mobile/playback/commands/transport.dart';
import 'package:duskcue_mobile/playback/commands/wire.dart';
import 'playback_observation.dart';

RequestStep requestStep(String path) {
  if (path == '/api/v1/playback/prepare') return RequestStep.prepare;
  if (path == '/api/v1/playback-commands') return RequestStep.start;
  if (path.contains('/operations/')) return RequestStep.operation;
  return switch (path.split('/').last) {
    'configuration' => RequestStep.configuration,
    'checkpoint' => RequestStep.progress,
    'renew' => RequestStep.renewal,
    'withdraw' => RequestStep.withdraw,
    _ => RequestStep.status,
  };
}

class ObservedTransport extends PlaybackTransport {
  ObservedTransport(
    this.observation, {
    required super.identity,
    required super.clock,
  });
  final PlaybackObservation observation;

  Future<T> _observe<T>(RequestStep request, Future<T> result) {
    final step = observation.step;
    final timer = Stopwatch()..start();
    unawaited(
      result.then<void>(
        (_) {},
        onError: (Object problem) {
          observation.refusal(
            step,
            request,
            problem,
            timer.elapsedMilliseconds,
          );
        },
      ),
    );
    return result;
  }

  @override
  Future<PlaybackContext> context({bool forCleanup = false}) =>
      _observe(RequestStep.context, super.context(forCleanup: forCleanup));

  @override
  Future<List<Wire>> files(String item, PlaybackScope scope) =>
      _observe(RequestStep.files, super.files(item, scope));

  @override
  Future<VodReply> call(
    String method,
    String path,
    PlaybackScope scope, {
    Wire? body,
    String? etag,
    bool forCleanup = false,
    Duration timeout = const Duration(seconds: 5),
  }) => _observe(
    requestStep(path),
    super.call(
      method,
      path,
      scope,
      body: body,
      etag: etag,
      forCleanup: forCleanup,
      timeout: timeout,
    ),
  );

  @override
  RetainedOperation<VodReply> read(
    String path,
    PlaybackScope scope, {
    Duration timeout = const Duration(seconds: 5),
    bool forCleanup = false,
  }) {
    final operation = super.read(
      path,
      scope,
      timeout: timeout,
      forCleanup: forCleanup,
    );
    unawaited(_observe(requestStep(path), operation.result));
    return operation;
  }
}
