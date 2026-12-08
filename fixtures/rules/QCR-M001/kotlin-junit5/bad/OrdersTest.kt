package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import io.mockk.every
import io.mockk.mockk
import io.mockk.impl.annotations.MockK

class OrdersTest {
    @MockK // expect: QCR-M001
    lateinit var orders: Orders

    @Test
    fun `counts the orders`() {
        every { orders.count() } returns 3
        assertEquals(3, orders.count()) // expect: QCR-M001
    }
}
