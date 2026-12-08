package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class LoginSpec : FunSpec({
    test("logs in") {
        val session = Login().submit("standard_user", "secret_sauce")
        session.active shouldBe true
    }

    test("logs in") { // expect: QCR-D001
        val session = Login().submit("problem_user", "secret_sauce")
        session.active shouldBe true
    }
})
