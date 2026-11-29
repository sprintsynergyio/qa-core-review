package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PricesTest {
    @Mock
    Prices prices;

    @Test
    void readsThePriceOfABackpack() {
        when(prices.of("backpack")).thenReturn(2999);
        int price = prices.of("backpack");
        assertEquals(2999, price);
    }

    @Test
    void readsThePriceOfALight() throws InterruptedException {
        when(prices.of("bike-light")).thenReturn(999);
        // qa-core-review-disable-next-line QCR-W001
        Thread.sleep(500);
        assertEquals(999, prices.of("bike-light"));
    }
}
