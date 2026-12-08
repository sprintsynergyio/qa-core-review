@shop
Feature: Outline without a check
  @smoke # expect: QCR-A001
  Scenario Outline: Users see the products
    Given I am on the shop
    When I log in as "<user>"
    Then the products are listed

    Examples:
      | user          |
      | standard_user |
      | problem_user  |
