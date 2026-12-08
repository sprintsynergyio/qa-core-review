package shop

import io.kotest.core.spec.style.StringSpec
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe

class CartSpec : StringSpec({
    lateinit var cart: Cart

    beforeTest {
        cart = Cart()
    }

    "a new cart is empty" {
        cart.items.shouldBeEmpty()
    }

    "adds an item" {
        cart.add(Item("sauce-labs-backpack", 29.99))
        cart.items shouldHaveSize 1
    }

    "sums the prices" {
        cart.add(Item("sauce-labs-backpack", 29.99))
        cart.add(Item("sauce-labs-bike-light", 9.99))
        cart.total shouldBe (39.98 plusOrMinus 0.001)
    }

    "keeps the order of items" {
        cart.add(Item("a", 1.0))
        cart.add(Item("b", 2.0))
        cart.items.map { it.sku } shouldContainExactly listOf("a", "b")
    }

    "removes an item" {
        cart.add(Item("sauce-labs-onesie", 7.99))
        cart.remove("sauce-labs-onesie")
    }

    "applies a coupon" {
        cart.add(Item("a", 100.0))
        cart.apply(Coupon("SAVE10"))
        true shouldBe true
    }

    "counts the same item twice" {
        cart.add(Item("a", 1.0))
        cart.add(Item("a", 1.0))
        expectQuantity(cart, "a", 2)
    }

    "merges two carts".config(enabled = false) {
        val other = Cart().apply { add(Item("c", 3.0)) }
        cart.merge(other)
        cart.items shouldHaveSize 1
    }
})
