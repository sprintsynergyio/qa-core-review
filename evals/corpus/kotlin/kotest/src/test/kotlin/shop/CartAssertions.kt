package shop

import io.kotest.matchers.shouldBe

fun expectQuantity(cart: Cart, sku: String, quantity: Int) {
    cart.items.count { it.sku == sku } shouldBe quantity
}
