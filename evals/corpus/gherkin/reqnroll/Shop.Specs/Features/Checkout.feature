@checkout
Feature: Checkout

  Background:
    Given I am signed in as standard_user
    And the cart holds "Sauce Labs Backpack"

  Scenario: An order is confirmed
    When I check out as "Grace" "Hopper" "20500"
    And I finish the order
    Then the order is confirmed

  Scenario: A missing postal code is refused
    When I check out as "Grace" "Hopper" ""
    Then checkout stops with "Error: Postal Code is required"

  Scenario: The invoice is sent
    When I check out as "Grace" "Hopper" "20500"
    And I finish the order
    Then the invoice is sent

  @ignore
  Scenario: Paying with a voucher
    When I pay with a voucher
    Then the order is confirmed

  Scenario: The order is placed
    When I check out as "Grace" "Hopper" "20500"
    And I finish the order
