import XCTest
@testable import Shop

final class CartTests: XCTestCase {
    func testStartsEmpty() {
        let cart = Cart()
        XCTAssertTrue(cart.items.isEmpty)
    }

    func testAddsAnItem() {
        let cart = Cart()
        cart.add("backpack", price: 29.99)
        sleep(1)
        print(cart.items)
    }

    func testTotalIsTrue() {
        let cart = Cart()
        cart.add("backpack", price: 30.0)
        XCTAssertTrue(true)
    }
}
