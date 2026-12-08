@checkout
Feature: Checkout

  Background:
    Given I am signed in as the standard user
    And I have added "Sauce Labs Backpack" to the cart

  Scenario: A complete order is confirmed
    When I check out as "Grace" "Hopper" "20500"
    And I finish the order
    Then the order is confirmed

  Scenario Outline: Checkout rejects a missing field
    When I check out without a "<field>"
    Then checkout stops with "<message>"

    Examples:
      | field       | message                        |
      | first name  | Error: First Name is required  |
      | last name   | Error: Last Name is required   |
      | postal code | Error: Postal Code is required |

  Scenario: The overview shows the item total
    When I check out as "Grace" "Hopper" "20500"
    Then the item total is shown

  Scenario: The overview shows the tax
    When I check out as "Grace" "Hopper" "20500"
    Then the tax is "$2.40"

  Scenario: The order is confirmed after finishing
    When I check out as "Grace" "Hopper" "20500"
    And I finish the order
    Then the order is confirmed
