package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class OrderTest {
    @Test // expect: QCR-A001
    fun `places an order`() {
        val order = Orders().place("backpack")
        order.confirm()
    }

    @Test
    fun `totals an order`() {
        assertEquals(29.99, Orders().place("backpack").total)
    }
}
