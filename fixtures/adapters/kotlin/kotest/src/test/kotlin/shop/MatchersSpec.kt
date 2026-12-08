package shop

import io.kotest.assertions.assertSoftly
import io.kotest.assertions.throwables.shouldNotThrow
import io.kotest.assertions.throwables.shouldNotThrowAny
import io.kotest.assertions.throwables.shouldNotThrowExactly
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.assertions.throwables.shouldThrowAny
import io.kotest.assertions.throwables.shouldThrowExactly
import io.kotest.assertions.throwables.shouldThrowWithMessage
import io.kotest.assertions.timing.continually
import io.kotest.assertions.timing.eventually
import io.kotest.assertions.withClue
import io.kotest.core.spec.style.FunSpec
import io.kotest.data.forAll
import io.kotest.data.forNone
import io.kotest.data.row
import io.kotest.datatest.withData
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.shouldBe
import io.kotest.matchers.shouldNotBe
import io.kotest.property.Arb
import io.kotest.property.arbitrary.int
import io.kotest.property.checkAll
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runTest
import kotlin.time.Duration.Companion.seconds

class MatchersSpec : FunSpec({
    val cart = Cart()

    beforeSpec { Prices.load() }
    beforeContainer { cart.clear() }
    beforeEach { cart.clear() }
    beforeAny { cart.clear() }
    beforeTest { cart.add("apple") }
    afterTest { cart.clear() }
    afterEach { cart.clear() }
    afterAny { cart.clear() }
    afterContainer { cart.clear() }
    afterSpec { Prices.unload() }

    test("compares values") {
        cart.size shouldBe 1
        cart.size shouldNotBe 2
        cart.owner.shouldBeEqual("guest")
        cart.discount.shouldBeZero()
        cart.items.first().shouldBeSameInstanceAs(cart.items.first())
        cart.coupon.shouldBeNull()
        cart.owner.shouldNotBeNull()
        cart.paid.shouldBeTrue()
        cart.open.shouldBeFalse()
    }

    test("counts and contains") {
        cart.items shouldHaveSize 1
        cart.owner shouldHaveLength 5
        cart.removed.shouldBeEmpty()
        cart.note.shouldBeBlank()
        cart.items shouldContain "apple"
        cart.items shouldNotContain "pear"
        cart.items shouldContainAll listOf("apple")
        cart.items shouldContainExactly listOf("apple")
        cart.items shouldContainExactlyInAnyOrder listOf("apple")
        cart.prices shouldContainKey "apple"
        cart.owner shouldStartWith "gu"
        cart.owner shouldEndWith "st"
        cart.owner shouldBeIn listOf("guest", "admin")
        cart.owner shouldBeOneOf listOf("guest", "admin")
    }

    test("compares numbers and types") {
        cart.total shouldBeGreaterThan 0.0
        cart.total shouldBeGreaterThanOrEqual 0.5
        cart.total shouldBeGreaterThanOrEqualTo 0.5
        cart.total shouldBeLessThan 100.0
        cart.total shouldBeLessThanOrEqual 99.0
        cart.total shouldBeLessThanOrEqualTo 99.0
        cart.total.shouldBeBetween(0.0, 100.0)
        cart.total.shouldBePositive()
        cart.refund.shouldBeNegative()
        cart.shouldBeInstanceOf<Cart>()
        cart.shouldBeTypeOf<Cart>()
        cart.owner shouldMatch Regex("g.*")
    }

    test("checks what is thrown") {
        shouldThrow<IllegalArgumentException> { cart.add("") }
        shouldThrowExactly<IllegalArgumentException> { cart.add("") }
        shouldThrowAny { cart.add("") }
        shouldThrowWithMessage<IllegalArgumentException>("empty name") { cart.add("") }
        shouldNotThrow<IllegalStateException> { cart.add("pear") }
        shouldNotThrowAny { cart.add("plum") }
        shouldNotThrowExactly<IllegalStateException> { cart.add("fig") }
    }

    test("groups and repeats checks") {
        assertSoftly(cart) {
            size shouldBe 1
        }
        withClue("the owner") { cart.owner shouldBe "guest" }
        forAll(row("apple", 1), row("pear", 0)) { name, count -> cart.count(name) shouldBe count }
        forNone(row("plum")) { name -> cart.count(name) shouldBe 1 }
        checkAll(Arb.int(1..5)) { amount -> cart.add("apple", amount).size shouldBeGreaterThan 0 }
        eventually(5.seconds) { cart.synced shouldBe true }
        continually(1.seconds) { cart.size shouldBe 1 }
    }

    test("waits") {
        delay(2.seconds)
        runTest { delay(1_000) }
        cart.size shouldBe 1
    }

    context("data") {
        withData("apple", "pear") { name -> cart.add(name).size shouldBeGreaterThan 0 }
        withData(listOf(1, 2, 3)) { amount -> cart.add("apple", amount).size shouldBeGreaterThan 0 }
    }
})
