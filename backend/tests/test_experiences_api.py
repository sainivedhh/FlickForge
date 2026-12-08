from fastapi.testclient import TestClient

AUTH_HEADERS = {"X-API-Key": "dev-secret-key"}


def _sample_spec(title: str = "Demo") -> dict:
    return {
        "version": "1.0",
        "title": title,
        "startScene": "s1",
        "scenes": [
            {
                "id": "s1",
                "layers": [
                    {
                        "id": "t1",
                        "type": "text",
                        "content": "Hello",
                        "x": 20,
                        "y": 40,
                        "width": 200,
                        "height": 40,
                    }
                ],
                "interactions": [
                    {"type": "tap", "action": "gotoScene", "targetSceneId": "s2"}
                ],
            },
            {"id": "s2", "isEnd": True, "layers": []},
        ],
    }


def test_crud_experience_flow(client: TestClient) -> None:
    # Unauthorized without API key
    res = client.post("/api/experiences", json={"spec": _sample_spec()})
    assert res.status_code == 401

    # Create
    res = client.post("/api/experiences", json={"spec": _sample_spec()}, headers=AUTH_HEADERS)
    assert res.status_code == 201
    data = res.json()
    share_id = data["share_id"]
    assert data["title"] == "Demo"

    # Public fetch by share_id
    res = client.get(f"/api/experiences/{share_id}")
    assert res.status_code == 200
    assert res.json()["share_id"] == share_id

    # List
    res = client.get("/api/experiences", headers=AUTH_HEADERS)
    assert res.status_code == 200
    assert len(res.json()) == 1

    # Update
    res = client.put(
        f"/api/experiences/{share_id}",
        json={"spec": _sample_spec("Updated")},
        headers=AUTH_HEADERS,
    )
    assert res.status_code == 200
    assert res.json()["title"] == "Updated"

    # Delete
    res = client.delete(f"/api/experiences/{share_id}", headers=AUTH_HEADERS)
    assert res.status_code == 204

    # 404 after delete
    res = client.get(f"/api/experiences/{share_id}")
    assert res.status_code == 404


def test_invalid_spec_returns_422(client: TestClient) -> None:
    bad_spec = {"version": "1.0", "title": "Bad", "startScene": "missing", "scenes": []}
    res = client.post("/api/experiences", json={"spec": bad_spec}, headers=AUTH_HEADERS)
    assert res.status_code == 422
