Feature: One scenario only
  Scenario: The bike light
    Given I am on the shop
    When I log in as "visual_user"
    And I add "sauce-labs-bike-light" to the cart
    Then the badge shows 1
