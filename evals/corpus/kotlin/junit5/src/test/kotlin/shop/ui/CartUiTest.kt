package shop.ui

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.openqa.selenium.By
import shop.ui.pages.InventoryPage

class CartUiTest : BaseUiTest() {
    private val inventory by lazy { InventoryPage(driver) }

    @Test
    fun `adds a product to the cart`() {
        inventory.addToCart("sauce-labs-backpack")
        inventory.assertBadge(1)
    }

    @Test
    fun `lists the added products in the cart`() {
        inventory.addToCart("sauce-labs-backpack")
        inventory.addToCart("sauce-labs-bike-light")
        inventory.openCart().expectItems("Sauce Labs Backpack", "Sauce Labs Bike Light")
    }

    @Test
    fun `removes a product from the cart`() {
        inventory.addToCart("sauce-labs-onesie")
        val cart = inventory.openCart()
        driver.findElement(By.cssSelector("[data-test='remove-sauce-labs-onesie']")).click()
        cart.itemNames()
    }

    @Test
    fun `starts the checkout`() {
        inventory.addToCart("sauce-labs-backpack")
        inventory.openCart().checkout()
        assertEquals("Checkout: Your Information", driver.findElement(By.className("title")).text)
    }

    @Test
    fun `sorts the products by price`() {
        driver.findElement(By.cssSelector("#header_container > div.header_secondary_container > div > span > select")).click()
        driver.findElement(By.cssSelector("option[value='lohi']")).click()
        val prices = driver.findElements(By.className("inventory_item_price")).map { it.text.removePrefix("$").toDouble() }
        assertEquals(prices.sorted(), prices)
    }
}
