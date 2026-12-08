Feature: Focused scenario
  @only # expect: QCR-F001
  Scenario: The backpack
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    Then the badge shows 1
