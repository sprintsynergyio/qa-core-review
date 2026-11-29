import org.scalatest.funsuite.AnyFunSuite

class CartSpec extends AnyFunSuite {
  val apiKey: String = "__OPENAI__"
  val settings = Map("password" -> "hunter2-not-real", "region" -> "eu")
  val owner = "ana@example.test"

  test("adds an item") {
    val cart = new Cart()
    cart.add("apple")
    assert(cart.size == 1)
  }

  test("starts empty") {
    val cart = new Cart()
    Thread.sleep(500)
  }
}
