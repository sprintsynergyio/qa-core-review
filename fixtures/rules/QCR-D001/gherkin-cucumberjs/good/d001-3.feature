Feature: Same steps with other tables
  Scenario: Two items
    Given I am on the shop
    When I log in as "error_user"
    And I add "sauce-labs-onesie" to the cart
    And I add "sauce-labs-backpack" to the cart
    Then the badge shows 2
