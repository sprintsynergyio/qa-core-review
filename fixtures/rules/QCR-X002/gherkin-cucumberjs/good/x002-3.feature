Feature: No suppression
  Scenario: The two items
    Given I am on the shop
    When I log in as "error_user"
    And I add "sauce-labs-bike-light" to the cart
    And I add "sauce-labs-bolt-t-shirt" to the cart
    Then the badge shows 2
