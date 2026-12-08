package shop

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.kotest.assertions.fail

class DraftSpec : FunSpec({
    test("saves a draft") {
        val draft = Drafts().save("hello")
        fail("not written yet")
        draft.text shouldBe "hello" // expect: QCR-A003
    }
})
