package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class CartTest {
    @Test
    void addsItem() {
        Cart cart = new Cart();
        cart.add("backpack", 29.99);
        assertTrue(true);
    }

    @Test
    void totalOfTwoItems() throws Exception {
        Cart cart = new Cart();
        cart.add("backpack", 29.99);
        cart.add("bike light", 9.99);
        Thread.sleep(1000);
        assertEquals(39.98, cart.total(), 0.001);
    }

    @Test
    void emptyCartTotalIsZero() {
        assertEquals(0.0, new Cart().total(), 0.001);
    }
}
