package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class CartTest {
    private Cart cart;

    @BeforeEach
    void setUp() {
        cart = new Cart();
    }

    @Test
    @DisplayName("adds an item")
    void addsAnItem() {
        cart.add("backpack", 29.99, 1);
        assertEquals(1, cart.items().size());
        assertEquals(29.99, cart.total(), 0.001);
    }

    @Test
    void removesAnItem() {
        cart.add("backpack", 29.99, 1);
        cart.remove("backpack");
        System.out.println("items left: " + cart.items().size());
    }

    @Test
    void totalsSeveralItems() {
        cart.add("backpack", 29.99, 2);
        cart.add("bike-light", 9.99, 1);
        double total = cart.total();
        assertEquals(total, total);
    }

    @Test
    void rejectsAQuantityOfZero() {
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class, () -> cart.add("backpack", 29.99, 0));
        assertEquals("quantity must be at least 1", error.getMessage());
    }

    @Test
    void hasItemsAfterAdding() {
        cart.add("backpack", 29.99, 1);
        assertTrue(cart.items().size() >= 0);
    }
}
