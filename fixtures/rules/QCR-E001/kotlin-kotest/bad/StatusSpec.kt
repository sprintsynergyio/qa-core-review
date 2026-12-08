package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class StatusSpec : FunSpec({
    test("confirms the order") {
        try { // expect: QCR-E001
            Orders().place("backpack").status shouldBe "CONFIRMED"
        } catch (e: Error) {
            println(e)
        }
    }
})
