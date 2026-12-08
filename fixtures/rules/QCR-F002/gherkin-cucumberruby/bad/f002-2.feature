@ignore # expect: QCR-F002
Feature: Returns
  Scenario: Return an order
    Given I am on the shop
    When I log in as "problem_user"
    Then the badge shows 0
