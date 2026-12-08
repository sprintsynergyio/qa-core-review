# qa-core-review-disable QCR-A001 -- smoke checks that only open pages
Feature: Whole file with a reason
  Scenario: The shirt
    Given I am on the shop
    When I log in as "error_user"
    Then the products are listed
