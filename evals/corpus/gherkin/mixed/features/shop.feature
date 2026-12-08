Feature: Shop

  Background:
    Given I am signed in

  Scenario: Sorting by price
    When I sort by "Price (low to high)"
    Then the first product is "Sauce Labs Onesie"

  Scenario: Adding a product
    When I add "Sauce Labs Backpack" to the cart
    Then the badge shows 1

  Scenario: The list loads
    Then the products are shown

  Scenario: Sorting and adding
    When I sort by "Name (Z to A)"
    And I add "Sauce Labs Onesie" to the cart
    Then the badge shows 1

  Scenario: The cart is kept
    When I add "Sauce Labs Bike Light" to the cart
    Then the cart is saved

  Scenario: Removing a product
    When I add "Sauce Labs Bike Light" to the cart
    And I remove "Sauce Labs Bike Light" from the cart
    Then the badge shows 0
