package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CartTest {
    private val cart = Cart()

    @Test // expect: QCR-A001
    fun `adds an item`() {
        cart.add("backpack")
        cart.add("bike light")
    }

    @Test // expect: QCR-A001
    fun `empties the cart`() {
        cart.add("backpack")
        cart.clear()
        println(cart.size)
    }
}
