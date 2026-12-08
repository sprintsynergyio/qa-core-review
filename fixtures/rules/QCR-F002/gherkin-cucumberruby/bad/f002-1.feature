Feature: Skipped by tags
  @skip # expect: QCR-F002
  Scenario: Pay with a card
    Given I am on the shop
    When I log in as "standard_user"
    Then the badge shows 0

  @wip # expect: QCR-F002
  Scenario: Pay with a voucher
    Given I am on the shop
    When I log in as "visual_user"
    Then the badge shows 0
