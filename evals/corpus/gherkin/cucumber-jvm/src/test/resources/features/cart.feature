@ui
Feature: Cart

  Background:
    Given I am logged in as "standard_user"

  Scenario: One product gives a badge of one
    When I add "Sauce Labs Backpack" to the cart
    Then the cart badge shows 1

  Scenario: The cart holds the products in order
    When I add these products:
      | Sauce Labs Backpack   |
      | Sauce Labs Bike Light |
    And I open the cart
    Then the cart holds:
      | Sauce Labs Backpack   |
      | Sauce Labs Bike Light |

  Scenario: The subtotal adds the prices
    When I add "Sauce Labs Backpack" to the cart
    And I add "Sauce Labs Bike Light" to the cart
    And I open the cart
    Then the cart subtotal is 39.98

  Scenario: The cart is kept for later
    When I add "Sauce Labs Onesie" to the cart
    And I open the cart
    Then the cart is saved

  Scenario: Three products give a badge of three
    When I add "Sauce Labs Backpack" to the cart
    And I add "Sauce Labs Bike Light" to the cart
    And I add "Sauce Labs Onesie" to the cart
    Then the cart badge shows 3

  Scenario: One product gives a badge of one again
    When I add "Sauce Labs Backpack" to the cart
    Then the cart badge shows 1
