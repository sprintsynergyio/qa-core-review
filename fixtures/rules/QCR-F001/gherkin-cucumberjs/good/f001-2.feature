@onlyonce
Feature: A tag that only starts like only
  Scenario: The jacket
    Given I am on the shop
    When I log in as "problem_user"
    And I add "sauce-labs-fleece-jacket" to the cart
    Then the badge shows 1
