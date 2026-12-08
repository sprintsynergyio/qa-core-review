@cart
Feature: Cart

  Background:
    Given I am signed in as standard_user

  Scenario: One product gives a badge of one
    When I add "Sauce Labs Backpack" to the cart
    Then the badge shows 1

  Scenario: The cart lists the bike light
    Given the cart holds "Sauce Labs Bike Light"
    When I open the cart
    Then the cart lists Sauce Labs Bike Light

  Scenario: The cart page opens
    When I add "Sauce Labs Onesie" to the cart
    Then the cart is shown

  Scenario: The cart total
    When I add "Sauce Labs Backpack" to the cart
    And I open the cart
    Then the cart total is 29.99

  Scenario: The keyword of a step matters
    Then I add "Sauce Labs Onesie" to the cart
