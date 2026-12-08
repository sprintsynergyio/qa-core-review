Feature: Steps with And and But
  Scenario: The cart lists the jacket
    Given I am on the shop
    When I log in as "problem_user"
    And I add "sauce-labs-fleece-jacket" to the cart
    And I open the cart
    Then the cart lists "sauce-labs-fleece-jacket"
    But the badge shows 1
