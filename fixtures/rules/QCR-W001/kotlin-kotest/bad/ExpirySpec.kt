package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class ExpirySpec : FunSpec({
    test("expires the session") {
        val session = Login().submit("standard_user", "secret_sauce")
        Thread.sleep(1500) // expect: QCR-W001
        session.expired shouldBe true
    }
})
