package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify

class MailerSpec : FunSpec({
    test("sends the receipt") {
        val sender = mockk<SmtpSender>()
        every { sender.send(any()) } returns true
        Mailer(sender).sendReceipt("ana")
        verify { sender.send(any()) } // expect: QCR-M001
    }
})
