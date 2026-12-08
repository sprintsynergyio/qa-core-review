package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class LegacyCartTest {
    @Test
    void addsAnItem() {
        assertEquals(1, new Cart().add("apple").getItems().size());
    }
}
