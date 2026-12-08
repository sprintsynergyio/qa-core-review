Feature: Shop with behave

  Background:
    Given I am on the shop

  Scenario: Badge after adding
    When I add 2 items
    Then the badge shows 2

  Scenario: The keyword of a step matters
    Then I add 2 items

  Scenario: Prices and rates
    Then the price is 29.99
    And the rate is 0.5 or 1e3 or 2
    And I wait

  Scenario: Typing
    When I type hello then !! then x-1 and 1,000
    And I sort by price
    Then the list has 6 rows

  Scenario: A pending step
    Then the message "Welcome" is shown

  Scenario: Only waits
    When I wait
    And I sort by name
