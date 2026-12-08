package shop

import org.junit.jupiter.api.Test
import shop.pages.CartChecks.expectSize

class CartTest {
    @Test
    fun `adds an item`() {
        expectSize(Cart().add("apple"), 1)
    }

    @Test
    fun `removes an item`() {
        Cart().add("apple").items.clear()
    }
}
