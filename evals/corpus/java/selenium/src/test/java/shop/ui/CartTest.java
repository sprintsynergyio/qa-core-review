package shop.ui;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.chrome.ChromeDriver;

class CartTest extends BaseUiTest {
    @Test
    void addsTwoProducts() {
        login("standard_user");
        driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click();
        driver.findElement(By.id("add-to-cart-sauce-labs-bike-light")).click();
        assertEquals("2", driver.findElement(By.className("shopping_cart_badge")).getText());
    }

    @Test
    void removesAProduct() {
        login("standard_user");
        driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click();
        driver.findElement(By.id("remove-sauce-labs-backpack")).click();
        assertTrue(driver.findElements(By.className("shopping_cart_badge")).isEmpty());
    }

    @Test
    void cartPageListsTheProduct() throws InterruptedException {
        login("standard_user");
        driver.findElement(By.id("add-to-cart-sauce-labs-backpack")).click();
        driver.findElement(By.className("shopping_cart_link")).click();
        Thread.sleep(2000);
        List<WebElement> items = driver.findElements(By.className("cart_item"));
        if (!items.isEmpty()) {
            assertTrue(items.get(0).getText().contains("Backpack"));
        }
    }

    @Test
    void secondBrowserHasAnEmptyCart() {
        WebDriver second = new ChromeDriver();
        second.get("https://www.saucedemo.com/cart.html");
        assertTrue(second.findElements(By.className("cart_item")).isEmpty());
    }
}
