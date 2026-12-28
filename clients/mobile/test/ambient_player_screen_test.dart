// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

import 'dart:async';
import 'package:duskcue_mobile/models/profile_models.dart';
import 'package:duskcue_mobile/screens/ambient_player_screen.dart';
import 'package:duskcue_mobile/services/ambient_playback_service.dart';
import 'package:duskcue_mobile/services/api_client.dart';
import 'package:duskcue_mobile/services/service_providers.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

class FakeAmbient extends AmbientPlaybackService {
  FakeAmbient() : super(apiClient: DuskcueApiClient(), nativeAndroid: false);
  bool refuseStop = true, refuseRead = false;
  bool uncertain = false, requiresPlay = false;
  String? leaseError;
  bool withdrawalPending = false, settled = false;
  int reads = 0, stops = 0, checks = 0, seeks = 0;
  Completer<void>? stopGate, checkGate;
  @override
  Future<NativeAmbientPlaybackStatus> status() async {
    reads++;
    if (refuseRead) throw StateError('Unavailable');
    if (settled || withdrawalPending) {
      return NativeAmbientPlaybackStatus(
        isActive: !settled,
        state: settled ? 'idle' : 'cleanup',
        protocol: 'duskcue-vod-command/2',
        cleanupPending: !settled,
        withdrawalPending: !settled,
        error: settled ? null : 'cleanup_uncertain',
      );
    }
    return NativeAmbientPlaybackStatus(
      isActive: true,
      protocol: 'duskcue-vod-command/2',
      state: leaseError == 'lease_expired'
          ? 'cleanup'
          : uncertain
          ? 'uncertain'
          : 'ready',
      cleanupPending: leaseError == 'lease_expired',
      error: leaseError,
      requiresPlay: requiresPlay,
      channelName: 'Channel',
      positionMs: 1000,
      durationMs: 9000,
    );
  }

  @override
  Future<void> stop() async {
    stops++;
    await stopGate?.future;
    if (refuseStop) throw StateError('Unconfirmed');
  }

  @override
  Future<void> check() {
    checks++;
    final actual = (checkGate?.future ?? Future<void>.value()).then((_) {
      if (uncertain) requiresPlay = true;
      uncertain = false;
    });
    return actual.timeout(const Duration(seconds: 5));
  }

  @override
  Future<void> seek(int positionMs) async {
    seeks++;
    uncertain = true;
    requiresPlay = true;
    throw PlatformException(code: 'ambient_control_unavailable');
  }
}

void main() {
  Future<GoRouter> show(
    WidgetTester tester,
    FakeAmbient service, {
    double scale = 1,
    bool rtl = false,
  }) async {
    final router = GoRouter(
      initialLocation: '/ambient/player',
      routes: [
        GoRoute(
          path: '/ambient/player',
          builder: (_, _) => const AmbientPlayerScreen(),
        ),
        GoRoute(
          path: '/ambient',
          builder: (_, _) => const Scaffold(body: Text('Channels page')),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [ambientPlaybackServiceProvider.overrideWithValue(service)],
        child: MaterialApp.router(
          routerConfig: router,
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(
              context,
            ).copyWith(textScaler: TextScaler.linear(scale)),
            child: Directionality(
              textDirection: rtl ? TextDirection.rtl : TextDirection.ltr,
              child: child!,
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    return router;
  }

  testWidgets('failed Stop stays visible; confirmed Stop permits navigation', (
    tester,
  ) async {
    final service = FakeAmbient();
    final router = await show(tester, service);
    await tester.ensureVisible(find.text('Stop channel'));
    await tester.tap(find.text('Stop channel'));
    await tester.pumpAndSettle();
    expect(router.routeInformationProvider.value.uri.path, '/ambient/player');
    expect(service.reads, greaterThan(1));
    expect(
      find.text('Stop was not confirmed. Check status or try Stop again.'),
      findsOneWidget,
    );
    service.refuseStop = false;
    await tester.ensureVisible(find.text('Stop channel'));
    await tester.tap(find.text('Stop channel'));
    await tester.pumpAndSettle();
    expect(router.routeInformationProvider.value.uri.path, '/ambient');
    expect(service.stops, 2);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('lease loss keeps Check focused and requires explicit Play', (
    tester,
  ) async {
    final service = FakeAmbient()
      ..uncertain = true
      ..requiresPlay = true
      ..leaseError = 'lease_uncertain';
    final router = await show(tester, service);
    expect(find.text('Playback authorization is uncertain'), findsOneWidget);
    expect(find.byType(Slider), findsNothing);
    ButtonStyleButton button(String text) => tester.widget<ButtonStyleButton>(
      find.ancestor(
        of: find.text(text),
        matching: find.byWidgetPredicate((w) => w is ButtonStyleButton),
      ),
    );
    expect(button('Play').onPressed, isNull);
    expect(button('Pause').onPressed, isNull);
    final check = find.text('Check status');
    await tester.ensureVisible(check);
    final focus = Focus.of(tester.element(check));
    focus.requestFocus();
    await tester.pump();
    service.leaseError = null;
    await tester.tap(check);
    await tester.pumpAndSettle();
    expect(focus.hasFocus, isTrue);
    expect(find.text('Ready. Select Play to continue.'), findsOneWidget);
    expect(button('Play').onPressed, isNotNull);
    expect(button('Pause').onPressed, isNull);
    service.leaseError = 'lease_expired';
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.text('Playback authorization ended'), findsOneWidget);
    expect(button('Play').onPressed, isNull);
    expect(button('Stop channel').onPressed, isNotNull);
    expect(service.checks, 1);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('lost Stop stays on the player through read-only cleanup', (
    tester,
  ) async {
    final service = FakeAmbient();
    final router = await show(tester, service);
    final stop = find.text('Stop channel');
    await tester.ensureVisible(stop);
    service.withdrawalPending = true;
    await tester.tap(stop);
    await tester.pumpAndSettle();
    expect(find.text('Channel cleanup is not yet confirmed'), findsOneWidget);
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
    final check = find.text('Check status');
    await tester.ensureVisible(check);
    final focus = Focus.of(tester.element(check));
    focus.requestFocus();
    await tester.pump();
    service.settled = true;
    await tester.tap(check);
    await tester.pumpAndSettle();
    expect(focus.hasFocus, isTrue);
    expect(find.text('Channel stopped'), findsOneWidget);
    expect(router.routeInformationProvider.value.uri.path, '/ambient/player');
    expect(service.stops, 1);
    expect(service.checks, 1);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('failed status stops automatic polling and clears the channel', (
    tester,
  ) async {
    final service = FakeAmbient()..refuseRead = true;
    final router = await show(tester, service);
    expect(find.text('Playback status unavailable'), findsOneWidget);
    await tester.pump(const Duration(seconds: 10));
    expect(service.reads, 1);
    expect(find.text('Channel'), findsNothing);
    service.refuseRead = false;
    await tester.ensureVisible(find.text('Check status'));
    await tester.tap(find.text('Check status'));
    await tester.pumpAndSettle();
    expect(find.text('Channel'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('large text keeps controls scrollable without overflow', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final service = FakeAmbient();
    final router = await show(tester, service, scale: 2.4);
    await tester.ensureVisible(find.text('Stop channel'));
    expect(tester.takeException(), isNull);
    final semantics = tester.ensureSemantics();
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    semantics.dispose();
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('late confirmed Stop cannot navigate a newer viewing session', (
    tester,
  ) async {
    final service = FakeAmbient()
      ..refuseStop = false
      ..stopGate = Completer<void>();
    final router = await show(tester, service);
    await tester.ensureVisible(find.text('Stop channel'));
    await tester.tap(find.text('Stop channel'));
    await tester.pump();
    service.scopeChanged();
    service.stopGate!.complete();
    await tester.pumpAndSettle();
    expect(router.routeInformationProvider.value.uri.path, '/ambient/player');
    final message = find.text(
      'The viewing session changed. Check status to review any remaining cleanup.',
    );
    expect(message, findsOneWidget);
    final announcement = find
        .ancestor(of: message, matching: find.byType(Semantics))
        .first;
    expect(
      tester.widget<Semantics>(announcement).properties.liveRegion,
      isTrue,
    );
    expect(find.text('Check status'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('RTL status recovery preserves the focused control', (
    tester,
  ) async {
    final service = FakeAmbient();
    final router = await show(tester, service, rtl: true);
    await tester.ensureVisible(find.text('Check status'));
    final focus = Focus.of(tester.element(find.text('Check status')));
    focus.requestFocus();
    await tester.pump();
    expect(focus.hasFocus, isTrue);
    await tester.tap(find.text('Check status'));
    await tester.pumpAndSettle();
    expect(focus.hasFocus, isTrue);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('only Check status can make Play available after uncertainty', (
    tester,
  ) async {
    final service = FakeAmbient()..uncertain = true;
    final router = await show(tester, service);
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
    final check = find.text('Check status');
    await tester.ensureVisible(check);
    final focus = Focus.of(tester.element(check));
    focus.requestFocus();
    await tester.pump();
    await tester.tap(check);
    await tester.pumpAndSettle();
    expect(focus.hasFocus, isTrue);
    expect(find.text('Ready. Select Play to continue.'), findsOneWidget);
    expect(tester.widget<OutlinedButton>(play).onPressed, isNotNull);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('timed-out Check observes late native readiness without replay', (
    tester,
  ) async {
    final service = FakeAmbient()
      ..uncertain = true
      ..checkGate = Completer<void>();
    final router = await show(tester, service);
    final check = find.text('Check status');
    await tester.ensureVisible(check);
    await tester.tap(check);
    await tester.pump();
    await tester.pump(const Duration(seconds: 5));
    expect(service.checks, 1);
    expect(find.text('Ready. Select Play to continue.'), findsNothing);
    service.checkGate!.complete();
    await tester.pump();
    await tester.pump(const Duration(seconds: 2));
    expect(find.text('Ready. Select Play to continue.'), findsOneWidget);
    expect(service.checks, 1);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });

  testWidgets('failed seek refreshes the owner and disables stale controls', (
    tester,
  ) async {
    final service = FakeAmbient();
    final router = await show(tester, service);
    final slider = tester.widget<Slider>(find.byType(Slider));
    slider.onChangeStart!(5000);
    slider.onChangeEnd!(5000);
    await tester.pumpAndSettle();
    expect(service.seeks, 1);
    expect(find.byType(Slider), findsNothing);
    for (final label in ['Play', 'Pause']) {
      final button = find.ancestor(
        of: find.text(label),
        matching: find.byWidgetPredicate((widget) => widget is OutlinedButton),
      );
      expect(tester.widget<OutlinedButton>(button).onPressed, isNull);
    }
    final check = find.text('Check status');
    await tester.ensureVisible(check);
    await tester.tap(check);
    await tester.pumpAndSettle();
    expect(find.text('Ready. Select Play to continue.'), findsOneWidget);
    expect(service.seeks, 1);
    await tester.pumpWidget(const SizedBox());
    router.dispose();
    service.dispose();
  });
}
