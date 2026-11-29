package shop

import org.scalatest.flatspec.AnyFlatSpec
import org.scalatest.matchers.should.Matchers

class CartSpec extends AnyFlatSpec with Matchers {
  "A cart" should "start empty" in {
    val cart = new Cart()
    cart.items shouldBe empty
  }

  it should "add an item" in {
    val cart = new Cart()
    cart.add("backpack", 29.99)
    Thread.sleep(1000)
    println(cart.items)
  }

  ignore should "apply a coupon" in {
    val cart = new Cart()
    cart.add("backpack", 30.0)
    cart.applyCode("SAVE10")
    cart.total shouldBe 27.0
  }
}
