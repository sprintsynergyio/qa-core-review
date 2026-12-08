package shop.ui.pages

import org.junit.jupiter.api.Assertions.assertEquals
import org.openqa.selenium.By
import org.openqa.selenium.WebDriver

class InventoryPage(private val driver: WebDriver) {
    fun addToCart(sku: String) {
        driver.findElement(By.cssSelector("[data-test='add-to-cart-$sku']")).click()
    }

    fun openCart(): CartPage {
        driver.findElement(By.className("shopping_cart_link")).click()
        return CartPage(driver)
    }

    fun assertBadge(count: Int) {
        assertEquals(count.toString(), driver.findElement(By.className("shopping_cart_badge")).text)
    }
}
