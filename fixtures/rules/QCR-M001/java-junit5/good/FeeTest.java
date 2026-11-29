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

    // The reply of the mock goes into the code under test, and the result of that code is checked.
    @Test
    void returnsTheReferenceOfTheCharge() {
        when(gateway.charge("4111", 1000)).thenReturn(new Charge(true, "ref-9"));
        Receipt receipt = checkout.pay(1000, "4111");
        assertEquals("ref-9", receipt.reference());
    }
}
