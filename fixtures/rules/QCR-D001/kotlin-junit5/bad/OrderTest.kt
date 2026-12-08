package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class OrderTest {
    @Test
    fun `places an order`() {
        val order = Orders().place("backpack")
        assertEquals("NEW", order.status)
    }

    @Test // expect: QCR-D001
    fun `places an order again`() {
        // the same steps once more
        val order = Orders().place("backpack")
        assertEquals("NEW", order.status)
    }
}
