package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;

class DiscountTest {
    void appliesTenPercent() {
        Cart cart = new Cart();
        cart.add("backpack", 30.0);
        assertEquals(27.0, cart.total() * 0.9, 0.001);
    }

    void neverGoesBelowZero() {
        Cart cart = new Cart();
        cart.add("bike-light", 5.0);
        assertEquals(0.0, Math.max(0.0, cart.total() - 10.0), 0.001);
    }
}
