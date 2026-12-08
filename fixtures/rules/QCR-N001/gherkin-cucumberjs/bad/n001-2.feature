Feature: Login # expect: QCR-N001
  Background:
    Given I am on the shop

  Scenario: Standard user
    When I log in as "standard_user"
    Then the badge shows 0

  Scenario: Visual user
    When I log in as "visual_user"
    Then the badge shows 0
