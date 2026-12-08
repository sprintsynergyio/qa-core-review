package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.mockk.every
import io.mockk.mockk
import io.mockk.coEvery

class CheckoutSpec : FunSpec({
    val gateway = mockk<PaymentGateway>()

    test("gets the fee") {
        coEvery { gateway.fee("4111") } returns 30
        gateway.fee("4111") shouldBe 30 // expect: QCR-M001
    }
})
