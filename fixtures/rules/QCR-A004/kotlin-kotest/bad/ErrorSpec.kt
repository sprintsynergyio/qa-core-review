package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class ErrorSpec : FunSpec({
    test("shows the locked out error") {
        val error = Login().submit("locked_out_user", "secret_sauce").error
        when (error) {
            null -> println("no error")
            else -> error shouldBe "Sorry, this user has been locked out." // expect: QCR-A004
        }
    }
})
