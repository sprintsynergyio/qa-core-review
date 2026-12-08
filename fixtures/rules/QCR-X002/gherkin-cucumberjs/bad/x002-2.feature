# qa-core-review-disable QCR-A001 # expect: QCR-X002
Feature: Whole file with no reason
  Scenario: The onesie # expect: QCR-A001
    Given I am on the shop
    When I log in as "visual_user"
    Then the products are listed
