package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import io.mockk.every
import io.mockk.mockk
import io.mockk.impl.annotations.InjectMockKs
import io.mockk.impl.annotations.MockK

class OrdersTest {
    @MockK
    lateinit var store: OrderStore

    @InjectMockKs
    lateinit var orders: Orders

    @Test
    fun `counts the orders`() {
        every { store.all() } returns listOf(Order("a"), Order("b"))
        assertEquals(2, orders.count())
    }
}
