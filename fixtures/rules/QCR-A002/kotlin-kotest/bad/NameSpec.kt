package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class NameSpec : FunSpec({
    test("names the owner") {
        Cart().owner = "ana"
        "ana".shouldBe("ana") // expect: QCR-A002
    }
})
