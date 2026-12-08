package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.assertj.core.api.Assertions.assertThat

class CartTest {
    @Test
    fun `totals the cart`() {
        val cart = Cart().add("backpack")
        assertThat(cart.total) // expect: QCR-A003
    }
}
