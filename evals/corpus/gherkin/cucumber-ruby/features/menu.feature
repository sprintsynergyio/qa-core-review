Feature: Menu

  Background:
    Given I am signed in as visual_user

  Scenario: The cart opens from the products
    When I open the cart
    Then the cart is remembered

  Scenario: A product is added from the list
    When I add "Sauce Labs Fleece Jacket" to the cart
    Then the badge shows 1

  Scenario: The jacket is in the cart
    When I add "Sauce Labs Fleece Jacket" to the cart
    And I open the cart
    Then the cart lists "Sauce Labs Fleece Jacket"

  Scenario: A product is added from the list again
    When I add "Sauce Labs Fleece Jacket" to the cart
    Then the badge shows 1
