Feature: Cart

  Background:
    Given I am signed in as standard_user

  Scenario: One product gives a badge of one
    When I add "Sauce Labs Backpack" to the cart
    Then the badge shows 1

  Scenario: The cart lists the products
    When I add these products:
      | Sauce Labs Backpack   |
      | Sauce Labs Bike Light |
    And I open the cart
    Then the cart lists "Sauce Labs Bike Light"

  Scenario: Removing the only product
    When I add "Sauce Labs Onesie" to the cart
    And I open the cart
    And I remove "Sauce Labs Onesie" from the cart
    Then the badge is gone

  Scenario: The cart is kept after a reload
    When I add "Sauce Labs Onesie" to the cart
    Then the cart is remembered

  Scenario: Two products give a badge of two
    When I add "Sauce Labs Backpack" to the cart
    And I add "Sauce Labs Bolt T-Shirt" to the cart
    Then the badge shows 2
