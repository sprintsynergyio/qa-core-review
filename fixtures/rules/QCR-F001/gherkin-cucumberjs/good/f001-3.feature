Feature: The word only in a title
  Scenario: Only the standard user sees the shirt
    Given I am on the shop
    When I log in as "performance_glitch_user"
    And I add "sauce-labs-bolt-t-shirt" to the cart
    Then the badge shows 1
