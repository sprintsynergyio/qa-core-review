Feature: Different data
  Scenario: Jacket badge
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-fleece-jacket" to the cart
    Then the badge shows 1

  Scenario: Shirt badge
    Given I am on the shop
    When I log in as "standard_user"
    And I add "sauce-labs-bolt-t-shirt" to the cart
    Then the badge shows 1
