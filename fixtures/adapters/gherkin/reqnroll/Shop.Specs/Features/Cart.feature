Feature: Cart with Reqnroll

  Background:
    Given an empty cart

  Scenario: Adding items
    When I add 2 items
    Then the cart has 2 items

  Scenario: Adding by name
    When I add the backpack
    Then the cart holds "backpack"
    And THE TOTAL IS 1

  Scenario: The keyword of a step matters
    Then I add 1 item

  Scenario: Any keyword for StepDefinition
    Given the cart is checked
    When the cart is checked

  Scenario: Pending steps
    Given the shop is open
    Then the receipt is sent

  Scenario: Thrown pending step
    Given the shop is open
    Then the invoice is printed
