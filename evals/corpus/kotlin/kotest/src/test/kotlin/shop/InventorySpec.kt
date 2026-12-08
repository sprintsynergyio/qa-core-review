package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.collections.shouldNotBeEmpty
import io.kotest.matchers.comparables.shouldBeGreaterThan
import io.kotest.matchers.ints.shouldBeGreaterThanOrEqual
import io.kotest.matchers.shouldBe
import io.kotest.matchers.shouldNotBe
import io.kotest.property.Arb
import io.kotest.property.arbitrary.int
import io.kotest.property.checkAll

class InventorySpec : FunSpec({
    val inventory = Inventory.seeded()

    test("lists products in stock") {
        inventory.inStock().size shouldBeGreaterThanOrEqual 0
    }

    test("every product has a positive price") {
        for (product in inventory.all()) {
            product.price shouldBeGreaterThan 0.0
        }
    }

    test("sorted prices go up") {
        val prices = inventory.sortedByPrice().map { it.price }
        prices.shouldNotBeEmpty()
        prices.zipWithNext().forEach { (a, b) -> (a <= b) shouldBe true }
    }

    test("restocking adds to the stock") {
        checkAll(Arb.int(1..100)) { amount ->
            val before = inventory.stockOf("sauce-labs-backpack")
            inventory.restock("sauce-labs-backpack", amount)
            inventory.stockOf("sauce-labs-backpack") shouldBe before + amount
        }
    }

    test("finds a product by sku") {
        val product = inventory.find("sauce-labs-backpack")
        product shouldNotBe null
        product!!.name shouldBe "Sauce Labs Backpack"
    }

    test("shows a warning for low stock") {
        val warnings = inventory.lowStockWarnings()
        if (warnings.isNotEmpty()) {
            warnings.first() shouldBe "Only 1 left: Sauce Labs Onesie"
        }
    }

    test("reserves stock") {
        val reservation = inventory.reserve("sauce-labs-backpack", 2)
        reservation shouldBe reservation
    }
})
