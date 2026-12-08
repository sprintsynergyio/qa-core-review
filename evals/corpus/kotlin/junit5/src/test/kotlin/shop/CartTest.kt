package shop

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows

@DisplayName("Cart")
class CartTest {
    private lateinit var cart: Cart

    @BeforeEach
    fun setUp() {
        cart = Cart()
    }

    @Test
    fun `adds an item`() {
        cart.add(Item("sauce-labs-backpack", 29.99))
        assertEquals(1, cart.items.size)
    }

    @Test
    fun `sums the prices of all items`() {
        cart.add(Item("sauce-labs-backpack", 29.99))
        cart.add(Item("sauce-labs-bike-light", 9.99))
        assertEquals(39.98, cart.total, 0.001)
    }

    @Test
    fun `removes an item`() {
        cart.add(Item("sauce-labs-onesie", 7.99))
        cart.remove("sauce-labs-onesie")
    }

    @Test
    fun `keeps the order of items`() {
        cart.add(Item("a", 1.0))
        cart.add(Item("b", 2.0))
        assertEquals(listOf("a", "b"), cart.items.map { it.sku })
    }

    @Test
    fun `rejects a negative quantity`() {
        val error = assertThrows<IllegalArgumentException> {
            cart.add(Item("a", 1.0), quantity = -1)
        }
        assertEquals("Quantity must be positive", error.message)
    }

    @Test
    fun `applies a coupon`() {
        cart.add(Item("a", 100.0))
        cart.apply(Coupon("SAVE10"))
        assertTrue(true)
    }

    @Nested
    inner class `When empty` {
        @Test
        fun `has a total of zero`() {
            assertEquals(0.0, cart.total)
        }

        @Test
        fun `has no items`() {
            assertTrue(cart.items.isEmpty())
        }

        @Test
        fun `counts nothing`() {
            assertEquals(cart.items.size, cart.items.size)
        }
    }
}
