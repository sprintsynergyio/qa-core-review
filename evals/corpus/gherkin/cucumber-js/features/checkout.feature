@checkout
Feature: Checkout

  Background:
    Given I am logged in as the standard user
    And I have "Sauce Labs Backpack" in the cart

  @smoke
  Scenario: Complete an order
    When I check out with "Ada" "Lovelace" "10115"
    And I finish the order
    Then I see the order confirmation

  Scenario: The overview shows the total with tax
    When I check out with "Ada" "Lovelace" "10115"
    Then the total is "$32.39"

  Scenario Outline: Missing information is rejected
    When I check out with "<first>" "<last>" "<zip>"
    Then I see the checkout error "<error>"

    Examples:
      | first | last     | zip   | error                          |
      |       | Lovelace | 10115 | Error: First Name is required  |
      | Ada   |          | 10115 | Error: Last Name is required   |
      | Ada   | Lovelace |       | Error: Postal Code is required |

  Scenario: Cancel goes back to the cart
    When I start the checkout
    And I cancel the checkout
    Then I am back on the cart page

  @skip
  Scenario: Pay with a saved card
    When I check out with my saved card
    Then the order is paid

  Scenario: The overview lists the products
    When I check out with "Ada" "Lovelace" "10115"
    Then the overview lists "Sauce Labs Backpack"

  Scenario: Finishing the order empties the cart
    When I check out with "Ada" "Lovelace" "10115"
    And I finish the order
    Then the cart is cleared
