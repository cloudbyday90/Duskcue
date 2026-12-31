// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

export const EVENT_CANDIDATE_CASE = 'services::transcoding::launcher::tests::event::actual_managed_event_publishes_playable_assets_before_encoder_exit';

export const REQUIRED_MANAGED_CASES = Object.freeze([
    'services::transcoding::launcher::tests::actual_production_managed_ffmpeg_writes_a_finite_completed_hls_playlist',
    'services::transcoding::launcher::tests::actual_active_managed_ffmpeg_releases_child_before_cache_and_permit',
    EVENT_CANDIDATE_CASE,
    'services::sandbox::owned_output::tests::actual_mandatory_bootstrap_denies_later_exec_network_and_outside_paths',
    'services::sandbox::owned_output::tests::actual_constructor_refuses_missing_corrupt_and_wrong_arch_policy_before_main',
    'services::sandbox::owned_output::tests::abandoned_managed_observer_terminates_after_stdout_eof_before_output_cleanup',
    'services::sandbox::owned_output::tests::actual_short_managed_output_survives_delayed_bootstrap_observation',
]);

export const PRODUCER_CASE = 'services::transcoding::arguments::tests::real_audio_first_default_description_and_selected_srt_decode_through_production_arguments';
export const REQUIRED_UNIT_CASES = Object.freeze([
    'services::overlays::tests::fonts::owned_font_round_trip_preserves_outlines_and_stroke',
    'services::overlays::tests::fonts::scan_dir_skips_malformed_fonts_and_keeps_valid_family',
    'services::overlays::tests::fonts::otf_and_collection_use_the_first_owned_face',
    'services::overlays::tests::text_parity::original_ttf_positions_and_missing_glyph',
    'services::overlays::tests::text_parity::cff_pair_adjustment_and_negative_bearing',
    'services::overlays::tests::text_parity::original_ink_coverage_and_padding',
    'services::overlays::tests::text_parity::stroke_edge_and_translucent_fill_match',
    'services::overlays::tests::text_parity::text_placement_and_backdrop_use_ink_dimensions',
    'services::overlays::tests::text_parity::text_rejects_extreme_work_before_rasterization',
    'services::overlays::tests::text_parity::disk_dilation_matches_neighborhood_maximum',
    'services::overlays::tests::composite_text_overlay_renders_pixels',
    'services::overlays::tests::composite_text_overlay_with_backdrop',
    'services::overlays::tests::composite_text_overlay_without_font_errors',
    'services::overlays::tests::render_svg_basic',
    'services::overlays::tests::render_svg_invalid_returns_error',
    'services::overlays::svg::tests::explicit_font_shapes_visible_text',
    'services::overlays::svg::tests::scaling_clipping_and_alpha_are_preserved',
    'services::overlays::svg::tests::filter_and_pattern_pixels_are_visible',
    'services::overlays::svg::tests::embedded_rasters_and_nested_svg_render',
    'services::overlays::svg::tests::external_images_never_resolve',
    'services::overlays::svg::tests::gzip_xml_and_file_limits_are_enforced',
    'services::overlays::svg::tests::raster_and_layer_budgets_reject_oversize',
    'services::overlays::svg::tests::nested_documents_share_limits',
    'services::runtime::pin_tests::joined_result_survives_in_place_destruction',
    'services::runtime::pin_tests::failed_join_drops_pending_work_and_preserves_http_and_io_ownership',
    'services::scheduler::cancellation_tests::cancellation_after_pending_timer_releases_handler_once',
    'services::scheduler::temporal_tests::cron_is_exclusive_and_stays_in_utc_across_clock_changes',
    'services::scheduler::temporal_tests::intervals_and_fallbacks_preserve_elapsed_time_and_fractions',
    'domains::temporal_tests::task_run_preserves_utc_precision_offsets_and_nulls',
    'domains::temporal_tests::media_dates_are_calendar_days',
    'domains::live_tv::feed::imports::tests::temporal_xmltv_offsets_keep_repeated_times_distinct',
    'domains::live_tv::catalog::tests::window_requires_offsets_bounds_and_preserves_exact_instants',
    'services::event_streams::tests::output_cancellation_wakes_an_idle_body_independently_of_producer_drop',
    'services::event_streams::tests::idle_disconnect_releases_slot_and_preserves_other_connections',
    'domains::auth::validation_tests::invitation_checks_email_and_optional_display_name',
    'domains::auth::validation_tests::device_token_rejects_invalid_codes_without_echoing_them',
    'domains::playback::validation_tests::nested_observations_preserve_the_failing_index',
    'domains::playback::validation_tests::playback_distinguishes_missing_and_out_of_range_values',
    'domains::household_security::handlers::validation_tests::invalid_passkey_shape_preserves_the_private_error',
    'services::transcoding::output_profile::tests::actual_completed_output_seek_recovery_and_root_retirement_are_owned',
    'services::transcoding::arguments::tests::hls_output_defaults_to_append_only_event_publication',
    'services::sandbox::descriptors::tests::private_policy_is_cloexec_sealed_and_cannot_be_changed',
    'services::sandbox::descriptors::tests::owned_pipe_acknowledges_both_stages_and_rejects_partial_eof',
    'services::sandbox::descriptors::tests::partial_acknowledgment_cancellation_closes_reader_and_fresh_pipe_completes',
    'services::sandbox::descriptors::tests::complete_acknowledgment_with_wrong_nonce_is_refused',
    'services::sandbox::descriptors::tests::missing_acknowledgment_times_out_while_writer_stays_owned',
    'workers::geoip_updater::tests::regular_city_file_with_dated_directory_is_extracted',
    'workers::geoip_updater::tests::requires_one_regular_city_member',
    'workers::geoip_updater::tests::invalid_paths_links_and_extended_headers_refuse_the_entire_archive',
    'workers::geoip_updater::tests::limits_count_skipped_members_and_tar_padding',
    'workers::geoip_updater::tests::corrupt_or_trailing_data_after_city_is_rejected',
]);
export const REQUIRED_UNIT_PREFIXES = Object.freeze([
    'services::vod_lifecycle::tests::',
    'domains::playback::file_delivery::tests::',
    'services::transcoding::readiness::tests::',
    'services::transcoding::lifecycle::readiness_tests::',
    'services::transcoding::lifecycle::tests::',
    'services::sandbox::wire::tests::',
    'services::sandbox::descriptors::tests::',
    'services::sandbox::managed_elf::tests::',
    'services::sandbox::filter::tests::',
]);

export function selectedUnitCases(inventory) {
    const selected = inventory.filter((test) => REQUIRED_UNIT_CASES.includes(test) || REQUIRED_UNIT_PREFIXES.some((prefix) => test.startsWith(prefix)));
    for (const prefix of REQUIRED_UNIT_PREFIXES) {
        if (!selected.some((test) => test.startsWith(prefix))) throw new Error(`The current library artifact has no ${prefix} cases.`);
    }
    for (const test of REQUIRED_UNIT_CASES) {
        if (!selected.includes(test)) throw new Error(`The current library artifact has no ${test} case.`);
    }
    if (selected.some((test) => !/^[A-Za-z0-9_:]+$/.test(test))) throw new Error('The library artifact contains an invalid test selector.');
    return selected.sort();
}
