Feature: Copied scenario
  Scenario: Backpack badge
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    Then the badge shows 1

  Scenario: Backpack badge again # expect: QCR-D001
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    Then the badge shows 1
