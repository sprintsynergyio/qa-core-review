package shop

import io.kotest.core.spec.style.AnnotationSpec
import io.kotest.core.spec.style.BehaviorSpec
import io.kotest.core.spec.style.DescribeSpec
import io.kotest.core.spec.style.ExpectSpec
import io.kotest.core.spec.style.FeatureSpec
import io.kotest.core.spec.style.FreeSpec
import io.kotest.core.spec.style.FunSpec
import io.kotest.core.spec.style.ShouldSpec
import io.kotest.core.spec.style.StringSpec
import io.kotest.core.spec.style.WordSpec
import io.kotest.core.test.TestCase
import io.kotest.matchers.shouldBe

class CartFunSpec : FunSpec({
    context("adding") {
        test("adds one") { Cart().add("a").size shouldBe 1 }
        xtest("adds two") { Cart().add("a").add("b").size shouldBe 2 }
        ftest("adds three") { Cart().add("a").add("b").add("c").size shouldBe 3 }
    }
    xcontext("removing") {
        test("removes one") { Cart().remove("a").size shouldBe 0 }
    }
    fcontext("clearing") {
        test("clears") { Cart().clear().size shouldBe 0 }
    }
    test("is enabled on CI").config(enabled = System.getenv("CI") != null) { Cart().size shouldBe 0 }
    test("has a condition").config(enabledIf = { true }) { Cart().size shouldBe 0 }
    test("has a reason").config(enabledOrReasonIf = { Enabled.enabled }) { Cart().size shouldBe 0 }
})

class CartStringSpec : StringSpec({
    "starts empty" { Cart().size shouldBe 0 }
    "!is skipped by its name" { Cart().size shouldBe 0 }
    "f:is focused by its name" { Cart().size shouldBe 0 }
    "is switched off".config(enabled = false) { Cart().size shouldBe 0 }
})

class CartDescribeSpec : DescribeSpec({
    describe("a cart") {
        it("starts empty") { Cart().size shouldBe 0 }
        xit("is skipped") { Cart().size shouldBe 0 }
        fit("is focused") { Cart().size shouldBe 0 }
        xdescribe("skipped group") { it("never runs") { Cart().size shouldBe 0 } }
        fdescribe("focused group") { it("runs alone") { Cart().size shouldBe 0 } }
    }
})

class CartBehaviorSpec : BehaviorSpec({
    given("a cart") {
        `when`("an item is added") {
            then("it holds one") { Cart().add("a").size shouldBe 1 }
            xthen("it holds none") { Cart().size shouldBe 0 }
        }
        When("it is cleared") {
            Then("it is empty") { Cart().clear().size shouldBe 0 }
        }
        and("a coupon") {
            then("it is applied") { Cart().apply("SAVE10") shouldBe true }
        }
    }
    Given("an empty cart") {
        And("no items") {
            then("the total is zero") { Cart().total shouldBe 0.0 }
        }
    }
    xgiven("a skipped cart") { then("never runs") { Cart().size shouldBe 0 } }
    Context("a context") { then("runs") { Cart().size shouldBe 0 } }
})

class CartShouldSpec : ShouldSpec({
    should("start empty") { Cart().size shouldBe 0 }
    xshould("be skipped") { Cart().size shouldBe 0 }
    fshould("be focused") { Cart().size shouldBe 0 }
})

class CartWordSpec : WordSpec({
    "A cart" should {
        "start empty" { Cart().size shouldBe 0 }
    }
    "A full cart" When {
        "it is cleared" { Cart().clear().size shouldBe 0 }
    }
    "An old cart" `when` {
        "it expires" { Cart().expired shouldBe true }
    }
})

class CartFreeSpec : FreeSpec({
    "a cart" - {
        "starts empty" { Cart().size shouldBe 0 }
    }
})

class CartFeatureSpec : FeatureSpec({
    feature("checkout") {
        scenario("pays") { Checkout().pay() shouldBe true }
        xscenario("refunds") { Checkout().refund() shouldBe true }
    }
})

class CartExpectSpec : ExpectSpec({
    context("a cart") {
        expect("starts empty") { Cart().size shouldBe 0 }
        xexpect("is skipped") { Cart().size shouldBe 0 }
    }
})

class CartAnnotationSpec : AnnotationSpec() {
    @Test
    fun startsEmpty() {
        Cart().size shouldBe 0
    }
}

class CartInitSpec : FunSpec() {
    private val cart = Cart()

    override suspend fun beforeTest(testCase: TestCase) {
        cart.clear()
    }

    init {
        test("adds one") { cart.add("a").size shouldBe 1 }
    }
}
