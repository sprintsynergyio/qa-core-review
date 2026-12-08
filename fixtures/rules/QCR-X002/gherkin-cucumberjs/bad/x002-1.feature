Feature: Suppression with no reason
  Scenario: The backpack
    Given I am on the shop
    When I log in as "standard_user"
    # qa-core-review-disable-next-line QCR-G001 # expect: QCR-X002
    And I add the backpack # expect: QCR-G001
    Then the badge shows 1
