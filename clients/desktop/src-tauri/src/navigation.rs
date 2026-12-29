// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use url::Url;

pub(super) fn forwarded_routes(args: &[String]) -> impl Iterator<Item = String> + '_ {
    args.iter()
        .skip(1)
        .filter_map(|raw| Url::parse(raw).ok().and_then(|url| route_from_url(&url)))
}

pub(super) fn route_from_url(url: &Url) -> Option<String> {
    if url.scheme() != "duskcue" {
        return None;
    }

    let host = url.host_str().unwrap_or_default();
    let mut segments = url
        .path_segments()
        .map(|segments| {
            segments
                .filter(|segment| !segment.is_empty())
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();

    match host {
        "play" => segments
            .first()
            .map(|id| format!("/play/{}", sanitize_segment(id))),
        "media" => segments
            .first()
            .map(|id| format!("/media/{}", sanitize_segment(id))),
        "library" | "libraries" => segments
            .first()
            .map(|id| format!("/libraries/{}", sanitize_segment(id)))
            .or_else(|| Some("/libraries".to_string())),
        "notifications" => Some("/settings/notifications".to_string()),
        "settings" => {
            if let Some(section) = segments.pop() {
                Some(format!("/settings/{}", sanitize_segment(section)))
            } else {
                Some("/settings".to_string())
            }
        }
        "dashboard" | "home" => Some("/dashboard".to_string()),
        "live-tv" if segments.is_empty() => Some("/live-tv".to_string()),
        "auth" if segments.first() == Some(&"link") => Some("/auth/link".to_string()),
        _ => None,
    }
}

fn sanitize_segment(segment: &str) -> String {
    segment
        .chars()
        .filter(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.'))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::forwarded_routes;

    fn routes(args: &[&str]) -> Vec<String> {
        forwarded_routes(&args.iter().map(|s| s.to_string()).collect::<Vec<_>>()).collect()
    }

    #[test]
    fn a_secondary_launch_forwards_one_allowed_link_once() {
        assert_eq!(routes(&["desktop", "duskcue://live-tv"]), ["/live-tv"]);
        assert!(routes(&["duskcue://settings"]).is_empty());
        assert!(routes(&[]).is_empty());
    }

    #[test]
    fn multiple_arguments_preserve_only_recognized_duskcue_routes() {
        assert_eq!(
            routes(&[
                "desktop",
                "--flag",
                "duskcue://media/abc-123",
                "https://live-tv",
                "duskcue://unknown",
                "duskcue://live-tv/extra",
                "duskcue://settings/notifications"
            ]),
            ["/media/abc-123", "/settings/notifications"]
        );
    }

    #[test]
    fn settings_and_media_stay_on_the_existing_route_allowlist() {
        assert!(routes(&["desktop", "file:///tmp/file", "duskcue://play"]).is_empty());
        assert_eq!(
            routes(&[
                "desktop",
                "duskcue://play/episode_2?source=remote",
                "duskcue://library/one",
                "duskcue://notifications"
            ]),
            [
                "/play/episode_2",
                "/libraries/one",
                "/settings/notifications"
            ]
        );
    }
}
