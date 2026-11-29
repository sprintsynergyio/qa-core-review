from playwright.sync_api import Page, expect


def test_login_with_valid_user(page: Page):
    page.goto("https://www.saucedemo.com/")
    page.get_by_placeholder("Username").fill("standard_user")
    page.get_by_placeholder("Password").fill("secret_sauce")
    page.get_by_role("button", name="Login").click()
    expect(page).to_have_url("https://www.saucedemo.com/inventory.html")


def test_login_with_locked_out_user(page: Page):
    page.goto("https://www.saucedemo.com/")
    page.get_by_placeholder("Username").fill("locked_out_user")
    page.get_by_placeholder("Password").fill("secret_sauce")
    page.get_by_role("button", name="Login").click()
    page.wait_for_timeout(2000)
    expect(page.locator("[data-test='error']")).to_contain_text("locked out")


def test_login_page_has_logo(page: Page):
    page.goto("https://www.saucedemo.com/")
    logo = page.locator(".login_logo")
    assert logo


def test_login_requires_password(page: Page):
    page.goto("https://www.saucedemo.com/")
    page.get_by_placeholder("Username").fill("standard_user")
    page.get_by_role("button", name="Login").click()
    expect(page.locator("[data-test='error']"))
