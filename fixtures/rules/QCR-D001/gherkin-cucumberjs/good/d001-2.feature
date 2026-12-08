Feature: An outline with many rows
  Scenario Outline: Badge for one item
    Given I am on the shop
    When I log in as "<user>"
    And I add "sauce-labs-bike-light" to the cart
    Then the badge shows 1

    Examples:
      | user          |
      | visual_user   |
      | problem_user  |
