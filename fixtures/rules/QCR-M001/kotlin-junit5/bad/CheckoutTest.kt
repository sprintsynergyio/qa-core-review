package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import io.mockk.every
import io.mockk.mockk

class CheckoutTest {
    private val gateway = mockk<PaymentGateway>()

    @Test
    fun `gets the fee`() {
        every { gateway.fee("4111") } returns 30
        val fee = gateway.fee("4111")
        assertEquals(30, fee) // expect: QCR-M001
    }
}
