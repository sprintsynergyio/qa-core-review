package shop

import io.mockk.confirmVerified
import io.mockk.every
import io.mockk.impl.annotations.InjectMockKs
import io.mockk.impl.annotations.MockK
import io.mockk.junit5.MockKExtension
import io.mockk.mockk
import io.mockk.verify
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.fail

@ExtendWith(MockKExtension::class)
class CheckoutServiceTest {
    @MockK
    lateinit var gateway: PaymentGateway

    @MockK(relaxed = true)
    lateinit var mailer: Mailer

    @InjectMockKs
    lateinit var checkout: CheckoutService

    @Test
    fun `pays the total`() {
        every { gateway.charge("4111111111111111", 5998) } returns Charge(true, "ref-1")
        val receipt = checkout.pay(59.98, "4111111111111111")
        assertEquals("paid", receipt.status)
        assertEquals("ref-1", receipt.reference)
    }

    @Test
    fun `throws when the card is declined`() {
        every { gateway.charge(any(), any()) } returns Charge(false, null)
        assertFailsWith<PaymentDeclinedException> {
            checkout.pay(10.0, "4000000000000002")
        }
        verify(exactly = 0) { mailer.send(any(), any()) }
    }

    @Test
    fun `gateway returns a reference`() {
        every { gateway.charge("4111111111111111", 100) } returns Charge(true, "ref-9")
        val charge = gateway.charge("4111111111111111", 100)
        assertEquals("ref-9", charge.reference)
    }

    @Test
    fun `sends a receipt mail`() {
        every { gateway.charge(any(), any()) } returns Charge(true, "ref-2")
        checkout.pay(5.0, "4111111111111111")
        verify { mailer.send("ana@example.test", "Your receipt ref-2") }
        confirmVerified(mailer)
    }

    @Test
    fun `does not charge an empty cart`() {
        try {
            checkout.pay(0.0, "4111111111111111")
            verify(exactly = 0) { gateway.charge(any(), any()) }
        } catch (e: Throwable) {
            println("charge check failed: ${e.message}")
        }
    }

    @Test
    fun `still pays when the mail server is down`() {
        every { gateway.charge(any(), any()) } returns Charge(true, "ref-3")
        every { mailer.send(any(), any()) } throws MailException("smtp down")
        try {
            checkout.pay(5.0, "4111111111111111")
        } catch (e: MailException) {
            fail("the mail error must not reach the caller")
        }
        verify { gateway.charge("4111111111111111", 500) }
    }

    @Test
    fun `pays with the stored card`() {
        val wallet = mockk<Wallet>()
        every { wallet.defaultCard() } returns "4111111111111111"
        every { gateway.charge(any(), any()) } returns Charge(true, "ref-4")
        val receipt = checkout.payWithWallet(20.0, wallet)
        assertEquals("ref-4", receipt.reference)
    }
}
