package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.api.Assumptions.assumeTrue

class ShippingTest {
    @Test
    fun `ships abroad`() {
        assumeTrue(Shipping.carrierReady())
        assertEquals(15.0, Shipping().costFor("DE"))
    }
}
