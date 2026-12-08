package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import io.mockk.every
import io.mockk.mockk

class CheckoutTest {
    private val gateway = mockk<PaymentGateway>()

    @Test
    fun `adds the fee`() {
        every { gateway.fee("4111") } returns 30
        assertEquals(1030, Checkout(gateway).total(1000, "4111"))
    }
}
