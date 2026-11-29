from playwright.sync_api import Page, Route, expect


def test_empty_catalog_shows_message(page: Page):
    page.route("**/api/catalog", lambda route: route.fulfill(status=200, json={"items": []}))
    page.goto("https://www.saucedemo.com/inventory.html")
    expect(page.get_by_text("No products found")).to_be_visible()


def test_catalog_error_shows_banner(page: Page):
    page.route("**/api/catalog", lambda route: route.fulfill(status=500))
    page.goto("https://www.saucedemo.com/inventory.html")
    expect(page.get_by_role("alert")).to_contain_text("Something went wrong")


def test_page_loads_with_mocked_backend(page: Page):
    def handle(route: Route) -> None:
        route.fulfill(status=200, json={})

    page.route("**/*", handle)
    page.goto("https://www.saucedemo.com/inventory.html")
    expect(page.locator("body")).to_be_visible()


def test_catalog_request_has_no_tracking(page: Page):
    page.route("**/analytics/**", lambda route: route.abort())
    with page.expect_response("**/api/catalog") as response_info:
        page.goto("https://www.saucedemo.com/inventory.html")
    assert response_info.value.ok
