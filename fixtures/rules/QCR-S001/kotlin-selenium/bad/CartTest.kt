package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.openqa.selenium.By

class CartTest {
    private val driver = Browsers.shared()

    @Test
    fun `adds to the cart`() {
        driver.findElement(By.cssSelector("#inventory_container > div > div:nth-child(3) > button")).click() // expect: QCR-S001
        assertEquals("1", driver.findElement(By.className("shopping_cart_badge")).text)
    }
}
