package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe

class DraftSpec : FunSpec({
    test("saves a draft") {
        Drafts().save("hello").text shouldBe "hello"
    }
})
