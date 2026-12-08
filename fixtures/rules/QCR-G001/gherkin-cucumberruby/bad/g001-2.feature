Feature: A step nobody wrote
  Background:
    Given I am on the shop
    And the shop has a sale # expect: QCR-G001

  Scenario: Sale prices
    When I log in as "standard_user"
    Then the badge shows 0

  Scenario: Sale banner
    When I log in as "visual_user"
    Then the badge shows 0
