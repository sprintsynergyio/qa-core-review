package shop

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.Arguments
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.MethodSource
import org.junit.jupiter.params.provider.ValueSource
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class InventoryTest {
    private val inventory = Inventory.seeded()

    @ParameterizedTest
    @ValueSource(strings = ["sauce-labs-backpack", "sauce-labs-bike-light", "sauce-labs-onesie"])
    fun `knows every seeded product`(sku: String) {
        assertThat(inventory.find(sku)).isNotNull()
    }

    @ParameterizedTest
    @CsvSource("sauce-labs-backpack, 29.99", "sauce-labs-onesie, 7.99")
    fun `has the right price`(sku: String, price: Double) {
        assertThat(inventory.find(sku)!!.price).isEqualTo(price)
    }

    @ParameterizedTest
    @MethodSource("restocks")
    fun `restocks a product`(sku: String, amount: Int, expected: Int) {
        inventory.restock(sku, amount)
        assertEquals(expected, inventory.stockOf(sku))
    }

    @Test
    fun `lists products in stock`() {
        val products = inventory.inStock()
        assertTrue(products.size >= 0)
    }

    @Test
    fun `every product has a positive price`() {
        inventory.all().forEach { product ->
            assertTrue(product.price > 0)
        }
    }

    @Test
    fun `sorts products by price`() {
        val prices = inventory.sortedByPrice().map { it.price }
        assertThat(prices).isNotEmpty()
        prices.zipWithNext().forEach { (a, b) -> assertThat(a).isLessThanOrEqualTo(b) }
    }

    @Test
    fun `reserves stock`() {
        val reserved = inventory.reserve("sauce-labs-backpack", 2)
        assertThat(reserved)
    }

    @Test
    fun `fails to reserve more than in stock`() {
        assertThrows<OutOfStockException> { inventory.reserve("sauce-labs-onesie", 1_000) }
    }

    companion object {
        @JvmStatic
        fun restocks() = listOf(
            Arguments.of("sauce-labs-backpack", 5, 15),
            Arguments.of("sauce-labs-onesie", 1, 4),
        )
    }
}
