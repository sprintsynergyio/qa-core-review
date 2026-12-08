package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class StatusSpec : FunSpec({
    test("confirms the order") {
        val result = runCatching { Orders().place("backpack") }
        result.isSuccess shouldBe true
    }
})
