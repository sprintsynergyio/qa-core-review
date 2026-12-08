package com.example.shop.pages;

import java.util.List;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;

public class InventoryPage {
    private final WebDriver driver;

    public InventoryPage(WebDriver driver) {
        this.driver = driver;
    }

    public void addToCart(String product) {
        String id = "add-to-cart-" + product.toLowerCase().replace(' ', '-');
        driver.findElement(By.id(id)).click();
    }

    public int badgeCount() {
        List<WebElement> badges = driver.findElements(By.className("shopping_cart_badge"));
        return badges.isEmpty() ? 0 : Integer.parseInt(badges.get(0).getText());
    }

    public void openCart() {
        driver.findElement(By.className("shopping_cart_link")).click();
    }

    public List<String> cartItems() {
        return driver.findElements(By.className("inventory_item_name")).stream().map(WebElement::getText).toList();
    }
}
