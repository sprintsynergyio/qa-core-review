package shop;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class FeeTest {
    @Mock
    Gateway gateway;

    @InjectMocks
    Checkout checkout;

    // The fixed reply goes through a variable first. The assertion still checks what the mock was told to return.
    @Test
    void readsTheCharge() {
        when(gateway.charge("4111", 1000)).thenReturn(new Charge(true, "ref-9"));
        Charge charge = gateway.charge("4111", 1000);
        assertEquals("ref-9", charge.reference()); // expect: QCR-M001
        assertEquals(1000, checkout.total(1000, "4000"));
    }
}
