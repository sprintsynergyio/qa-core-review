Feature: Inventory
  Background:
    Given I am on the shop

  Scenario: The products are shown # expect: QCR-A001
    When I log in as "standard_user"
    Then the products are listed
