package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.api.Disabled

class ShippingTest {
    @Disabled("waits for the new carrier") // expect: QCR-F002
    @Test
    fun `ships abroad`() {
        assertEquals(15.0, Shipping().costFor("DE"))
    }
}
