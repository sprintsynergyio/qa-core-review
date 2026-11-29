from unittest.mock import patch

from shop.users import UserService


# One class of the module is replaced. UserService, the class under test, is real.
@patch("shop.users.UserRepository")
def test_greets_an_active_user(repository_class):
    repository_class.return_value.find_by_id.return_value = {"id": 7, "name": "Ana", "active": True}
    assert UserService().greeting(7) == "Welcome back, Ana"


@patch("shop.users.UserRepository")
def test_default_greeting(repository_class):
    repository_class.return_value.find_by_id.return_value = None
    text = UserService().greeting(99)
    assert text == "Welcome, guest"
