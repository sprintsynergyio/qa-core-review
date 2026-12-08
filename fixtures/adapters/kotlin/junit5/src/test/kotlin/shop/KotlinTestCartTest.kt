package shop

import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Ignore
import kotlin.test.Test
import kotlin.test.assertEquals

class KotlinTestCartTest {
    private var cart = Cart()

    @BeforeTest
    fun fill() {
        cart.add("apple")
    }

    @AfterTest
    fun empty() {
        cart.clear()
    }

    @Test
    fun countsTheItems() {
        assertEquals(1, cart.size)
    }

    @Ignore
    @Test
    fun countsTwice() {
        assertEquals(cart.size, cart.size)
    }
}
