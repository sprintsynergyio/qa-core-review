package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class OrderTest {
    @Test
    fun `places an order`() {
        val order = Orders().place("backpack")
        order.confirm()
        assertEquals("CONFIRMED", order.status)
    }
}
