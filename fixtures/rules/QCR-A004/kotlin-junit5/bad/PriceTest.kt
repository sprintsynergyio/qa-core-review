package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class PriceTest {
    @Test
    fun `every price is positive`() {
        Catalog().items().forEach { item ->
            assertTrue(item.price > 0) // expect: QCR-A004
        }
    }
}
