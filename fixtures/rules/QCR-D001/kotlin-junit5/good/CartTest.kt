package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource

class CartTest {
    @ParameterizedTest
    @ValueSource(strings = ["apple", "pear"])
    fun `adds a fruit`(name: String) {
        val cart = Cart().add(name)
        assertEquals(1, cart.size)
    }
}
