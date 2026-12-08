Feature: Cart without a check
  Scenario: Adding the backpack # expect: QCR-A001
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    And I open the cart

  Scenario: Adding the onesie is checked
    Given I am on the shop
    When I log in as "visual_user"
    And I add "sauce-labs-onesie" to the cart
    Then the badge shows 1
