import pytest
from pytest_bdd import given, parsers, then

from shop_api.client import ApiClient


@pytest.fixture
def context():
    return {}


@given(parsers.parse('the API at "{base_url}"'), target_fixture="client")
def api_client(base_url):
    return ApiClient(base_url, token="test-token")


@then(parsers.parse("the response status is {status:d}"))
def response_status(context, status):
    assert context["response"].status_code == status


@then(parsers.parse('the response has a "{field}" field'))
def response_has_field(context, field):
    assert field in context["response"].json()
