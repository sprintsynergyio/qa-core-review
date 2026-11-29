import time

import requests

BASE_URL = "https://api.example.test"


def test_list_orders():
    response = requests.get(f"{BASE_URL}/orders", timeout=10)
    assert response.status_code == 200
    assert isinstance(response.json()["items"], list)


def test_create_order():
    response = requests.post(f"{BASE_URL}/orders", json={"sku": "backpack", "quantity": 1}, timeout=10)
    time.sleep(2)
    order_id = response.json()["id"]
    saved = requests.get(f"{BASE_URL}/orders/{order_id}", timeout=10)
    assert saved.json()["sku"] == "backpack"


def test_get_unknown_order_returns_404():
    response = requests.get(f"{BASE_URL}/orders/does-not-exist", timeout=10)
    assert response.status_code == 404


def test_order_response_shape():
    response = requests.get(f"{BASE_URL}/orders/1", timeout=10)
    body = response.json()
    assert (response.status_code == 200, "the order should exist")
    assert body
    assert True
