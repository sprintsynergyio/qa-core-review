package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class PriceTest {
    @Test
    fun `every price is positive`() {
        val items = Catalog().items()
        assertEquals(6, items.size)
        items.forEach { item -> assertTrue(item.price > 0) }
    }
}
