Feature: Outline rows that all match
  Scenario Outline: Badges for each count
    Given I am on the shop
    When I log in as "standard_user"
    And I add "<item>" to the cart
    Then the badge shows <count>

    Examples:
      | item                  | count |
      | sauce-labs-backpack   | 1     |
      | sauce-labs-bike-light | 1     |
