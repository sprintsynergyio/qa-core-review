package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class StockTest {
    @Test
    fun `stock is never negative`() {
        for (sku in listOf("backpack", "bike-light")) {
            assertTrue(Catalog().stockOf(sku) >= 1)
        }
    }
}
