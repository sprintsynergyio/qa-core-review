package shop.ui.pages

import org.openqa.selenium.By
import org.openqa.selenium.WebDriver
import kotlin.test.assertEquals

class CartPage(private val driver: WebDriver) {
    fun itemNames(): List<String> = driver.findElements(By.className("inventory_item_name")).map { it.text }

    fun checkout() {
        driver.findElement(By.id("checkout")).click()
    }

    fun expectItems(vararg names: String) {
        assertEquals(names.toList(), itemNames())
    }
}
