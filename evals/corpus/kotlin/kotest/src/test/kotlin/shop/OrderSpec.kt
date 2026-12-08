package shop

import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import kotlinx.coroutines.delay

class OrderSpec : DescribeSpec({
    val db = TestDatabase.inMemory()
    val repository = OrderRepository(db)

    afterSpec {
        db.close()
    }

    describe("saving") {
        it("saves and loads an order") {
            val id = repository.save(Order(customer = "ana", total = 59.98))
            val loaded = repository.find(id)
            loaded.shouldNotBeNull()
            loaded.total shouldBe 59.98
        }

        it("expires old carts") {
            repository.save(Order(customer = "cy", total = 5.0, ttlMillis = 200))
            delay(1_000)
            repository.findByCustomer("cy").shouldBeNull()
        }

        xit("archives old orders") {
            repository.archiveOld() shouldBe 3
        }
    }

    describe("searching") {
        it("finds orders by customer") {
            repository.save(Order(customer = "dee", total = 3.0))
            repository.findByCustomer("dee").shouldNotBeNull()
        }

        it("counts orders by customer") {
            repository.save(Order(customer = "eve", total = 4.0))
            repository.countByCustomer("eve") shouldBe 1
        }

        it("finds orders by customer again") {
            repository.save(Order(customer = "dee", total = 3.0))
            repository.findByCustomer("dee").shouldNotBeNull()
        }
    }
})
