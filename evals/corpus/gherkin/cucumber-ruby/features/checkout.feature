@checkout
Feature: Checkout

  Background:
    Given I am signed in as standard_user
    And I add "Sauce Labs Backpack" to the cart

  Scenario: A complete order
    When I check out as "Ada" "Lovelace" "10115"
    And I finish the order
    Then the order is complete

  Scenario: The total includes tax
    When I check out as "Ada" "Lovelace" "10115"
    Then the total is "$32.39"

  Scenario: The first name is required
    When I check out as "" "Lovelace" "10115"
    Then the checkout error is "Error: First Name is required"

  Scenario: The receipt is emailed
    When I check out as "Ada" "Lovelace" "10115"
    And I finish the order
    Then a receipt is emailed

  Scenario: The summary is shown
    When I check out as "Ada" "Lovelace" "10115"
    Then the summary is printed

  @skip
  Scenario: A gift order
    When I check out as a gift
    Then the order is complete
