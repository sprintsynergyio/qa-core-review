package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class OrderTest {
    @Test
    fun `places an order`() {
        val order = Orders().place("bike-light")
        assertEquals("NEW", order.status)
    }

    @Test
    fun `pays an order`() {
        val order = Orders().place("bike-light").pay()
        assertEquals("PAID", order.status)
    }
}
