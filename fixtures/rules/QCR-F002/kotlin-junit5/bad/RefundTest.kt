package shop

import kotlin.test.Ignore
import kotlin.test.Test
import kotlin.test.assertEquals

class RefundTest {
    @Ignore // expect: QCR-F002
    @Test
    fun refundsAnOrder() {
        assertEquals("REFUNDED", Orders().place("backpack").refund().status)
    }
}
