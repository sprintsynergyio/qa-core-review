package shop

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.openqa.selenium.By

class MenuTest {
    private val driver = Browsers.shared()

    @Test
    fun `opens the menu`() {
        driver.findElement(By.id("react-burger-menu-btn")).click()
        driver.findElement(By.linkText("About")).click()
        assertTrue(driver.currentUrl!!.contains("saucelabs"))
    }
}
