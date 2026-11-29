import requests

API_TOKEN = "__GITHUB__"
JWT = "__JWT__"
PRIVATE_KEY = """__PRIVATE_KEY__"""


def test_login_returns_a_session():
    response = requests.post("https://api.example.test/login", json={"user": "ana", "password": "hunter2-not-real"})
    assert response.status_code == 200


def test_profile_needs_a_token():
    response = requests.get("https://api.example.test/me", headers={"Authorization": "Bearer __OPAQUE__"}, cookies=dict(session="s-1"))
    assert response.json()["mail"] == "ana@example.test"
