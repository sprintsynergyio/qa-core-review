package shop.pages

import kotlin.test.assertEquals
import shop.Cart

object CartChecks {
    fun expectSize(cart: Cart, size: Int) {
        assertEquals(size, cart.items.size)
    }
}
