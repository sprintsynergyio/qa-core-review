package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class LoginSpec : FunSpec({
    test("logs in") {
        val session = Login().submit("performance_glitch_user", "secret_sauce")
        session.active shouldBe true
    }

    test("logs in with the visual user") {
        val session = Login().submit("visual_user", "secret_sauce")
        session.active shouldBe true
    }
})
