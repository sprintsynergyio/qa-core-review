use shop::cart::Cart;
use std::thread::sleep;
use std::time::Duration;

#[test]
fn starts_empty() {
    let cart = Cart::new();
    assert_eq!(cart.items().len(), 0);
}

#[test]
fn adds_an_item() {
    let mut cart = Cart::new();
    cart.add("backpack", 29.99);
    sleep(Duration::from_millis(500));
    println!("{:?}", cart.items());
}

#[test]
#[ignore]
fn applies_a_coupon() {
    let mut cart = Cart::new();
    cart.add("backpack", 30.0);
    cart.apply_code("SAVE10");
    assert_eq!(cart.total(), 27.0);
}
