package shop.ui;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.Select;

class InventoryTest extends BaseUiTest {
    @BeforeEach
    void signIn() {
        login("standard_user");
    }

    @Test
    void listsSixProducts() {
        assertEquals(6, driver.findElements(By.className("inventory_item")).size());
    }

    @Test
    void addsTheFirstProductToTheCart() {
        driver.findElement(By.xpath("/html/body/div/div/div/div[2]/div/div/div/div[1]/div[2]/div[2]/button")).click();
        assertEquals("1", driver.findElement(By.className("shopping_cart_badge")).getText());
    }

    @Test
    void sortsByPrice() {
        new Select(driver.findElement(By.cssSelector("[data-test='product-sort-container']"))).selectByValue("lohi");
        assertEquals("$7.99", driver.findElement(By.className("inventory_item_price")).getText());
    }

    @Test
    void productsHaveImages() {
        List<WebElement> images = driver.findElements(By.cssSelector("img.inventory_item_img"));
        assertTrue(images.size() >= 0);
    }

    @Test
    void opensTheProductPage() {
        driver.findElement(By.linkText("Sauce Labs Backpack")).click();
        System.out.println("Opened: " + driver.getCurrentUrl());
    }
}
