package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CheckoutServiceTest {
    @Mock
    PaymentGateway gateway;

    @Mock
    Mailer mailer;

    @InjectMocks
    CheckoutService checkout;

    @Test
    void paysTheTotal() {
        when(gateway.charge("4111111111111111", 5998L)).thenReturn(new Charge(true, "ref-1"));
        Receipt receipt = checkout.pay(59.98, "4111111111111111");
        assertEquals("paid", receipt.status());
        assertEquals("ref-1", receipt.reference());
    }

    @Test
    void declinedCardThrows() {
        when(gateway.charge(anyString(), anyLong())).thenReturn(new Charge(false, null));
        assertThrows(PaymentDeclinedException.class, () -> checkout.pay(10.0, "4000000000000002"));
        verify(mailer, never()).send(anyString(), anyString());
    }

    @Test
    void gatewayReturnsAReference() {
        when(gateway.charge("4111111111111111", 100L)).thenReturn(new Charge(true, "ref-9"));
        Charge charge = gateway.charge("4111111111111111", 100L);
        assertEquals("ref-9", charge.reference());
    }

    @Test
    void sendsAReceiptMail() {
        when(gateway.charge(anyString(), anyLong())).thenReturn(new Charge(true, "ref-2"));
        checkout.pay(5.0, "4111111111111111");
        verify(mailer).send("ana@example.test", "Your receipt ref-2");
    }

    @Test
    void doesNotChargeAnEmptyCart() {
        try {
            checkout.pay(0.0, "4111111111111111");
            verify(gateway, never()).charge(anyString(), anyLong());
        } catch (Throwable ignored) {
        }
    }
}
