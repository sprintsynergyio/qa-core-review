@smoke
Feature: Tags that do not skip
  @regression @slow
  Scenario: The backpack badge
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    Then the badge shows 1
