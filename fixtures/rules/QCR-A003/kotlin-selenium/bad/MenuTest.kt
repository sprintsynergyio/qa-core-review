package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.assertNotNull
import org.openqa.selenium.By

class MenuTest {
    private val driver = Browsers.shared()

    @Test
    fun `shows the menu button`() {
        driver.get("https://www.saucedemo.com/inventory.html")
        assertNotNull(driver.findElement(By.id("react-burger-menu-btn"))) // expect: QCR-A003
    }
}
