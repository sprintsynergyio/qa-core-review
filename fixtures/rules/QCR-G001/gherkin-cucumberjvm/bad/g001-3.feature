Feature: A value of the wrong type
  Scenario Outline: Badges
    Given I am on the shop
    When I log in as "standard_user"
    Then the badge shows <count> # expect: QCR-G001

    Examples:
      | count |
      | 1     |
      | many  |
