package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable

class RefundTest {
    @EnabledIfEnvironmentVariable(named = "PAYMENTS_URL", matches = ".+", disabledReason = "needs the payment sandbox")
    @Test
    fun `refunds an order`() {
        assertEquals("REFUNDED", Orders().place("backpack").refund().status)
    }
}
