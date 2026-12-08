package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class StockTest {
    @Test
    fun `stock is never negative`() {
        for (item in Catalog().items()) {
            assertTrue(item.stock >= 0) // expect: QCR-A004
        }
    }
}
