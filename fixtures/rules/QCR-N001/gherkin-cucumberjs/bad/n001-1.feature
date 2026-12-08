Feature: Cart # expect: QCR-N001
  Scenario: One item
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    Then the badge shows 1

  Scenario: Two items
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-backpack" to the cart
    And I add "sauce-labs-onesie" to the cart
    Then the badge shows 2
