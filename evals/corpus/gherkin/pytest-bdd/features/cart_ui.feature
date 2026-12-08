Feature: Cart in the browser

  Background:
    Given I am signed in to the shop

  Scenario: The badge counts one product
    When I add "Sauce Labs Backpack" to the cart
    Then the badge shows 1

  Scenario: The cart lists the product
    When I add "Sauce Labs Bike Light" to the cart
    And I open the cart
    Then the cart lists "Sauce Labs Bike Light"

  Scenario: The checkout button is shown
    When I add "Sauce Labs Bike Light" to the cart
    And I open the cart
    Then the checkout button is there

  Scenario: Removing the product
    When I add "Sauce Labs Onesie" to the cart
    And I open the cart
    And I remove the product
    Then the cart has no items

  Scenario: Two products give a badge of two
    When I add "Sauce Labs Backpack" to the cart
    And I add "Sauce Labs Onesie" to the cart
    Then the badge shows 2
