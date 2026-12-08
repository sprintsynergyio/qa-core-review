Feature: Copy in another feature
  Scenario: Bike light in the cart # expect: QCR-D001
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    Then the badge shows 1
