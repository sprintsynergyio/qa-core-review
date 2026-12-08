@cart
Feature: Cart

  Background:
    Given I am signed in as the standard user

  Scenario: The badge counts the products
    When I add "Sauce Labs Backpack" to the cart
    Then the cart badge shows 1

  Scenario: The cart lists what was added
    When I add these products to the cart
      | product               |
      | Sauce Labs Backpack   |
      | Sauce Labs Bike Light |
    And I open the cart
    Then the cart lists these products
      | product               |
      | Sauce Labs Backpack   |
      | Sauce Labs Bike Light |

  Scenario: Removing the only product empties the cart
    Given I have added "Sauce Labs Onesie" to the cart
    When I open the cart
    And I remove "Sauce Labs Onesie" from the cart
    Then the cart is empty

  Scenario: The badge goes away after removing the product
    Given I have added "Sauce Labs Onesie" to the cart
    When I open the cart
    And I remove "Sauce Labs Onesie" from the cart
    Then the cart badge is gone

  Scenario: The cart shows the total
    Given I have added "Sauce Labs Backpack" to the cart
    When I open the cart
    Then the cart total is "$29.99"

  @skip
  Scenario: The cart is kept between sessions
    Given I have added "Sauce Labs Backpack" to the cart
    When I sign out and sign in again
    Then the cart badge displays 1
