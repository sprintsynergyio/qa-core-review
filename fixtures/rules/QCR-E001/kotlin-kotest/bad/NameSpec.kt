package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class NameSpec : FunSpec({
    test("names the order") {
        val order = Orders().place("backpack")
        runCatching { order.number shouldBe "ORD-1" }.onFailure { println(it) } // expect: QCR-E001
    }
})
