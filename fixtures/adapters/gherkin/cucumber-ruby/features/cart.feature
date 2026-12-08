Feature: Cart with Cucumber-Ruby

  Background:
    Given an empty cart

  Scenario: Adding items
    When I add 2 items
    Then the cart has 2 items

  Scenario: Adding by name
    When I add the BACKPACK
    Then the cart holds "BACKPACK"
    But the cart is not empty

  Scenario: Any keyword matches
    When the cart is checked
    Then I add 1 item

  Scenario: Printing is not a check
    When I add 1 item
    Then the total is shown

  Scenario: A pending step
    When I add 1 item
    Then the receipt is sent

  Scenario: A step with no definition
    When I add 1 item
    Then the cart is saved
