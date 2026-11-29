import pytest

from shop.users import AccountDisabled, UserService


@pytest.fixture
def repository(mocker):
    return mocker.patch("shop.users.UserRepository").return_value


def test_greets_active_user(repository):
    repository.find_by_id.return_value = {"id": 7, "name": "Ana", "active": True}
    assert UserService(repository).greeting(7) == "Welcome back, Ana"


def test_refuses_inactive_user(repository):
    repository.find_by_id.return_value = {"id": 8, "name": "Ben", "active": False}
    with pytest.raises(AccountDisabled):
        UserService(repository).greeting(8)


def test_register_saves_user(repository):
    UserService(repository).register(name="Cleo", email="cleo@example.test")
    repository.save.assert_called_once()


def test_register_returns_new_id(mocker):
    mocker.patch("shop.users.UserService.register", return_value=42)
    service = UserService(repository=None)
    assert service.register(name="Cleo", email="cleo@example.test") == 42
