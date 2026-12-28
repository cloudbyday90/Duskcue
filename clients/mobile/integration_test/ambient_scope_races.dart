// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'package:duskcue_mobile/playback/commands/wire.dart';
import 'package:duskcue_mobile/services/service_providers.dart';
import 'package:duskcue_mobile/stores/session_store.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'ambient_start_loss.dart';
import 'ambient_support.dart';

class AmbientScopeRaces {
  AmbientScopeRaces(this.f, this.channel);

  final AmbientHarness f;
  final MethodChannel channel;

  Future<void> _observed(bool fenced) async {
    final deadline = DateTime.now().add(const Duration(seconds: 25));
    do {
      if (await channel.invokeMethod<bool>('ambientScopeObserved', fenced) ==
          true) {
        return;
      }
      await f.tester.pump(const Duration(milliseconds: 80));
    } while (DateTime.now().isBefore(deadline));
    fail('Ambient scope barrier was not observed');
  }

  Future<void> _whileHeld(String point, Future<void> Function() work) async {
    await channel.invokeMethod<void>('ambientScopeArm', point);
    try {
      if (point != 'release') {
        await f.start();
        await _observed(false);
      }
      await work();
      await _observed(true);
    } finally {
      await channel.invokeMethod<void>('ambientScopeRelease');
    }
  }

  Future<void> _switch(String key) async {
    final selected = await f.container
        .read(profileServiceProvider)
        .switchProfile(entity(f.fixture[key]));
    f.container
        .read(sessionProvider.notifier)
        .resolveProfileScope(
          activeProfileId: selected.activeProfile.id,
          profileSelectionRequired: false,
        );
    await f.tester.pump(const Duration(milliseconds: 200));
  }

  Future<void> cleared() async {
    await f.until((s) => !s.isPlaying && !s.isActive && !s.cleanupPending);
    expect(await ambientJournalStart(channel), isNull);
    final deadline = DateTime.now().add(const Duration(seconds: 5));
    do {
      if (await channel.invokeMethod<bool>('ambientHostReleased') == true) {
        return;
      }
      await f.tester.pump(const Duration(milliseconds: 100));
    } while (DateTime.now().isBefore(deadline));
    fail('Ambient service retained after cleanup');
  }

  Future<void> profileRelease() async {
    await _whileHeld('release', () => _switch('peer_profile'));
    await f.until(
      (s) => s.cleanupPending && !s.isPlaying && s.requestId != null,
    );
    expect(f.status.channelName, isNull);
    expect(f.status.outputRevision, isNull);
  }

  Future<void> strongerRelease() async {
    await _whileHeld('release', () async {
      await f.api.post('/api/v1/auth/logout');
      f.api.setBearerToken(text(f.fixture['token']));
    });
    await cleared();
  }

  Future<Map<String, Object?>> storage() async {
    await _whileHeld('unsent', () async {
      await _switch('peer_profile');
      await f.tester.pump(const Duration(milliseconds: 5300));
    });
    await cleared();
    await _whileHeld('unsent', () async {
      final original = f.api.serverOrigin!;
      final token = f.api.bearerToken!;
      f.api.configure(Uri.parse(text(f.fixture['http_origin'])));
      await _observed(true);
      f.api.configure(original, bearerToken: token);
      await f.tester.pump(const Duration(milliseconds: 200));
    });
    await cleared();
    await _whileHeld('active', () => _switch('profile'));
    await f.until(
      (s) => s.cleanupPending && !s.isPlaying && s.requestId != null,
    );
    final start = entity(f.status.requestId, v7: true);
    final stored = await channel.invokeMapMethod<String, Object?>(
      'ambientJournalStop',
    );
    expect(stored?['start'], start);
    expect(stored?['phase'], 'active');
    final output = entity(stored?['output'], v7: true);
    expect(f.status.outputRevision, isNull);
    expect(f.status.videoFrames, 0);
    await expectLater(f.service.play(), throwsA(isA<PlatformException>()));
    await f.stop();
    await cleared();
    return {
      'start': start,
      'output': output,
      'late_unsent_clear': true,
      'server_boundary': true,
      'active_cleanup_only': true,
    };
  }
}
