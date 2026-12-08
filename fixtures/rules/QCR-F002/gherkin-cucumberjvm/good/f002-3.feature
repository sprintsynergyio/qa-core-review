Feature: The word skip in a title
  Scenario: Users can skip the tour
    Given I am on the shop
    When I log in as "visual_user"
    And I add "sauce-labs-onesie" to the cart
    Then the badge shows 1
