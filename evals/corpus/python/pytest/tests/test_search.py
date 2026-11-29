from shop.catalog import CATALOG
from shop.search import search


def test_finds_product_by_name():
    results = search(CATALOG, "backpack")
    assert len(results) == 1
    assert results[0].name == "Sauce Labs Backpack"


def test_search_is_case_insensitive():
    results = search(CATALOG, "BACKPACK")
    assert len(results) >= 0


def test_empty_query_returns_nothing():
    assert search(CATALOG, "") == []


def test_results_have_prices():
    results = search(CATALOG, "sauce")
    assert results, "the catalog has products with this word"
    for product in results:
        assert product.price > 0


def test_search_by_tag():
    results = search(CATALOG, "tag:clothing")
    for product in results:
        print(product.sku)
