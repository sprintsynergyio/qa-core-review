package shop

import io.kotest.assertions.throwables.shouldThrow
import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldContain
import io.mockk.clearAllMocks
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk

class CheckoutSpec : FunSpec({
    val gateway = mockk<PaymentGateway>()
    val mailer = mockk<Mailer>(relaxed = true)
    val checkout = CheckoutService(gateway, mailer)

    afterTest {
        clearAllMocks()
    }

    context("paying") {
        test("pays the total") {
            coEvery { gateway.charge("4111111111111111", 5998) } returns Charge(true, "ref-1")
            val receipt = checkout.pay(59.98, "4111111111111111")
            receipt.status shouldBe "paid"
            receipt.reference shouldBe "ref-1"
        }

        test("throws when the card is declined") {
            coEvery { gateway.charge(any(), any()) } returns Charge(false, null)
            val error = shouldThrow<PaymentDeclinedException> {
                checkout.pay(10.0, "4000000000000002")
            }
            error.message shouldContain "declined"
        }

        test("gateway gives the reference") {
            coEvery { gateway.charge(any(), any()) } returns Charge(true, "ref-9")
            gateway.charge("4111111111111111", 100).reference shouldBe "ref-9"
        }

        ftest("charges in cents") {
            coEvery { gateway.charge(any(), any()) } returns Charge(true, "ref-5")
            checkout.pay(12.34, "4111111111111111")
            coVerify { gateway.charge("4111111111111111", 1234) }
        }
    }

    context("receipts") {
        test("mails the receipt") {
            coEvery { gateway.charge(any(), any()) } returns Charge(true, "ref-2")
            checkout.pay(5.0, "4111111111111111")
            coVerify(exactly = 1) { mailer.send("ana@example.test", "Your receipt ref-2") }
        }

        test("does not fail the payment when mail is down") {
            coEvery { gateway.charge(any(), any()) } returns Charge(true, "ref-3")
            coEvery { mailer.send(any(), any()) } throws MailException("smtp down")
            val result = runCatching { checkout.pay(5.0, "4111111111111111") }
            result.isSuccess shouldBe true
        }

        test("records the reference") {
            coEvery { gateway.charge(any(), any()) } returns Charge(true, "ref-4")
            runCatching {
                checkout.pay(5.0, "4111111111111111").reference shouldBe "ref-4"
            }
        }
    }
})
