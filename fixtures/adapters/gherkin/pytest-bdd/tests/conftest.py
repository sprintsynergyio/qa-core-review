import pytest
from pytest_bdd import given, parsers


@pytest.fixture
def state():
    return {}


@given(parsers.string("the API is up"))
def api_up(state):
    state["base"] = "https://api.example.test"
