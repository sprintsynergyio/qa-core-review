package shop

import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions
import org.junit.jupiter.api.Assumptions.assumeTrue
import org.junit.jupiter.api.BeforeAll
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Disabled
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.condition.EnabledOnOs
import org.junit.jupiter.api.condition.OS
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.MethodSource
import org.junit.jupiter.params.provider.ValueSource
import kotlin.test.assertContains
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertFails
import kotlin.test.assertFailsWith
import kotlin.test.assertIs
import kotlin.test.assertIsNot
import kotlin.test.assertNotNull
import kotlin.test.assertTrue
import kotlin.test.expect
import kotlin.test.fail

@DisplayName("A cart")
class CartTest {
    private lateinit var cart: Cart

    companion object {
        @BeforeAll
        @JvmStatic
        fun loadPrices() {
            Prices.load()
        }

        @JvmStatic
        fun quantities() = listOf(1, 2)
    }

    @BeforeEach
    fun setUp() {
        cart = Cart()
    }

    @AfterEach
    fun tearDown() {
        cart.clear()
    }

    @Test
    fun `adds an item`() {
        cart.add("apple")
        assertEquals(1, cart.size)
        Assertions.assertEquals("apple", cart.items.first())
        assertTrue(cart.size >= 0)
        assertNotNull(cart.items)
        assertContains(cart.items, "apple")
        assertContentEquals(listOf("apple"), cart.items)
        assertIs<Cart>(cart)
        assertIsNot<String>(cart)
        expect(1) { cart.size }
    }

    @Test
    fun `rejects an empty name`() {
        assertThrows<IllegalArgumentException> { cart.add("") }
        assertFailsWith<IllegalArgumentException> { cart.add(" ") }
        assertFails { cart.add("\t") }
    }

    @ParameterizedTest
    @ValueSource(strings = ["apple", "pear"])
    fun `adds any fruit`(name: String) {
        cart.add(name)
        assertTrue(name in cart.items)
    }

    @ParameterizedTest
    @CsvSource("apple, 1", "pear, 2", "plum, 3")
    fun `counts each fruit`(name: String, count: Int) {
        repeat(count) { cart.add(name) }
        assertEquals(count, cart.items.count { it == name })
    }

    @ParameterizedTest
    @MethodSource("quantities")
    fun `adds a quantity`(quantity: Int) {
        cart.add("apple", quantity)
        assertEquals(quantity, cart.size)
    }

    @Disabled("SHOP-12: the coupon service is down")
    @Test
    fun `applies a coupon`() {
        assertEquals(9.0, cart.apply("SAVE10"))
    }

    @EnabledOnOs(OS.LINUX, disabledReason = "the printer runs on Linux only")
    @Test
    fun `prints a receipt`() {
        assumeTrue(Printer.ready())
        assertTrue(cart.print())
    }

    @Test
    fun `is not written yet`() {
        cart.add("apple")
        fail("not written yet")
        assertEquals(1, cart.size)
    }

    @Nested
    inner class `When empty` {
        @Test
        fun `has a total of zero`() {
            if (cart.size == 0) {
                assertEquals(0.0, cart.total)
            }
        }
    }
}
