package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PriceFormatterTest {
    @Test
    void formatsAWholeNumber() {
        assertEquals("$30.00", PriceFormatter.format(30));
    }

    @Test
    void formatsCents() {
        assertEquals("$7.99", PriceFormatter.format(7.99));
    }

    @Test
    void formatsCentsCorrectly() {
        assertEquals("$7.99", PriceFormatter.format(7.99));
    }

    @ParameterizedTest
    @CsvSource({"0, $0.00", "0.5, $0.50", "19.999, $20.00"})
    void formatsValues(double value, String text) {
        assertEquals(text, PriceFormatter.format(value));
    }

    @Test
    void formatsALargeNumber() {
        String text = PriceFormatter.format(1234567.5);
        assertNotNull(text);
        assertEquals("$1,234,567.50", text);
    }

    @Disabled
    @Test
    void formatsEuros() {
        assertEquals("10,00 EUR", PriceFormatter.format(10, "EUR"));
    }
}
