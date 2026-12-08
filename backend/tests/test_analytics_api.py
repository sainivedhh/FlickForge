from fastapi.testclient import TestClient

AUTH_HEADERS = {"X-API-Key": "dev-secret-key"}


def _create_experience(client: TestClient) -> str:
    spec = {
        "version": "1.0",
        "title": "Funnel Test",
        "startScene": "s1",
        "scenes": [
            {"id": "s1", "layers": []},
            {"id": "s2", "isEnd": True, "layers": []},
        ],
    }
    res = client.post("/api/experiences", json={"spec": spec}, headers=AUTH_HEADERS)
    assert res.status_code == 201
    return res.json()["share_id"]


def test_analytics_events_and_funnel(client: TestClient) -> None:
    share_id = _create_experience(client)

    events = [
        {"event_type": "view", "scene_id": "s1", "session_id": "sess-1"},
        {"event_type": "tap", "scene_id": "s1", "session_id": "sess-1"},
        {"event_type": "scene_change", "scene_id": "s2", "session_id": "sess-1"},
        {"event_type": "completion", "scene_id": "s2", "session_id": "sess-1"},
        {"event_type": "view", "scene_id": "s1", "session_id": "sess-2"},
    ]
    for ev in events:
        res = client.post(f"/api/experiences/{share_id}/analytics/events", json=ev)
        assert res.status_code == 202

    res = client.get(
        f"/api/experiences/{share_id}/analytics/funnel",
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 200
    funnel = res.json()
    assert funnel["total_views"] == 2
    assert funnel["total_taps"] == 1
    assert funnel["completions"] == 1
    assert funnel["completion_rate"] == 0.5
    assert funnel["scenes"][0]["scene_id"] == "s1"
    assert funnel["scenes"][0]["views"] == 2
    assert funnel["scenes"][0]["drop_off_rate"] == 0.5
