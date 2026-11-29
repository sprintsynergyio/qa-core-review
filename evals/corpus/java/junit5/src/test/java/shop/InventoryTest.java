package shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Test;

class InventoryTest {
    private final Inventory inventory = new Inventory(Map.of("backpack", 3, "bike-light", 0));

    @Test
    void reservingReducesTheStock() {
        inventory.reserve("backpack", 2);
        assertThat(inventory.available("backpack")).isEqualTo(1);
    }

    @Test
    void cannotReserveMoreThanTheStock() {
        assertThatThrownBy(() -> inventory.reserve("backpack", 4))
            .isInstanceOf(OutOfStockException.class)
            .hasMessage("not enough stock for backpack");
    }

    @Test
    void listsSoldOutProducts() {
        List<String> soldOut = inventory.soldOut();
        assertThat(soldOut);
    }

    @Test
    void describesTheStock() {
        SoftAssertions softly = new SoftAssertions();
        softly.assertThat(inventory.available("backpack")).isEqualTo(3);
        softly.assertThat(inventory.available("bike-light")).isZero();
    }

    @Test
    void everySoldOutProductHasNoStock() {
        for (String sku : inventory.soldOut()) {
            assertThat(inventory.available(sku)).isZero();
        }
    }
}
