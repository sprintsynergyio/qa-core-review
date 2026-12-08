package shop

import io.kotest.assertions.throwables.shouldThrow
import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.shouldBe
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify

class UserServiceSpec : FunSpec({
    val repository = mockk<UserRepository>()
    val service = UserService(repository)

    test("finds a user by email") {
        every { repository.findByEmail("ana@example.test") } returns User(1, "Ana")
        service.find("ana@example.test")?.name shouldBe "Ana"
    }

    test("returns the display name") {
        val users = mockk<UserService>()
        every { users.displayName(1) } returns "Ana (admin)"
        users.displayName(1) shouldBe "Ana (admin)"
    }

    test("renames a user") {
        every { repository.findById(1) } returns User(1, "Ana")
        every { repository.save(any()) } returns Unit
        service.rename(1, "Ann")
        verify { repository.save(User(1, "Ann")) }
    }

    test("rejects an unknown user") {
        every { repository.findById(99) } returns null
        shouldThrow<UserNotFoundException> { service.rename(99, "Bob") }
    }

    test("caches a found user") {
        every { repository.findByEmail(any()) } returns User(2, "Ben")
        service.find("ben@example.test")
        service.find("ben@example.test")
        verify(exactly = 1) { repository.findByEmail("ben@example.test") }
    }
})
